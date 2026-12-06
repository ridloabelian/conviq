interface Env {
  MAYAR_API_KEY?: string;
  MAYAR_WEBHOOK_TOKEN?: string;
  RAILS_BACKEND_URL?: string; // e.g., 'https://app.conviq.id'
}

interface MayarExtraData {
  accountId?: string;
  plan?: string;
  isSelfHosted?: boolean | string;
}

interface MayarWebhookPayload {
  event?: string;
  eventType?: string;
  email?: string;
  extraData?: MayarExtraData;
  data?: {
    id?: string;
    invoiceId?: string;
    paymentLinkId?: string;
    status?: boolean | string;
    email?: string;
    customerEmail?: string;
    extraData?: MayarExtraData;
  };
}

interface MayarInvoiceVerifyResponse {
  data?: {
    status?: boolean | string;
  };
}

interface RailsProvisionResponse {
  message?: string;
  success?: boolean;
  plan?: string;
}

const ALLOWED_PLANS = new Set(["growth", "business", "premium", "enterprise"]);
const PAID_STATUSES = new Set(["paid", "success", "settled"]);

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const webhookToken = context.env.MAYAR_WEBHOOK_TOKEN;
    if (!webhookToken) {
      console.error("Webhook error: MAYAR_WEBHOOK_TOKEN tidak dikonfigurasi pada Cloudflare env.");
      return new Response(
        JSON.stringify({ message: "Internal Server Error: Token webhook tidak dikonfigurasi." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const requestUrl = new URL(context.request.url);
    const incomingToken =
      requestUrl.searchParams.get("token") ||
      context.request.headers.get("X-Mayar-Webhook-Token") ||
      context.request.headers.get("X-Callback-Token") ||
      "";

    if (!timingSafeEqual(incomingToken, webhookToken)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const railsBackendUrl = context.env.RAILS_BACKEND_URL;
    if (!railsBackendUrl) {
      console.error("Webhook error: RAILS_BACKEND_URL tidak dikonfigurasi pada Cloudflare env.");
      return new Response(
        JSON.stringify({ message: "Internal Server Error: RAILS_BACKEND_URL tidak dikonfigurasi." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Read the incoming JSON body from Mayar.id
    const body = (await context.request.json()) as MayarWebhookPayload;
    console.log("Received Webhook from Mayar.id:", JSON.stringify(body));

    // Determine event type and payment status
    const eventType = body.event || body.eventType;
    const rawStatus = typeof body.data?.status === "string" ? body.data.status.toLowerCase() : body.data?.status;
    const isPaid =
      eventType === "payment.received" ||
      eventType === "transaction.paid" ||
      rawStatus === true ||
      rawStatus === "paid" ||
      rawStatus === "success";

    if (!isPaid) {
      return new Response(
        JSON.stringify({ message: "Webhook diterima tetapi status bukan berbayar/lunas, diabaikan." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Extract extraData (contains accountId and plan)
    const extraData = body.data?.extraData || body.extraData;
    if (!extraData || !extraData.accountId || !extraData.plan) {
      console.warn("Webhook warning: extraData tidak lengkap atau kosong.", extraData);
      return new Response(
        JSON.stringify({ message: "Data kustom (accountId atau plan) tidak ditemukan, diabaikan." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const { accountId, plan, isSelfHosted } = extraData;
    const cleanPlan = String(plan).toLowerCase();
    if (!ALLOWED_PLANS.has(cleanPlan)) {
      return new Response(
        JSON.stringify({ message: "Plan tidak valid." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const invoiceId = body.data?.invoiceId || body.data?.paymentLinkId || body.data?.id || "";
    const email = body.data?.customerEmail || body.data?.email || body.email || "N/A";

    // Defense-in-depth: double-check invoice status via Mayar API when MAYAR_API_KEY and invoiceId exist
    const apiKey = context.env.MAYAR_API_KEY;
    if (apiKey && invoiceId) {
      const isSandbox = apiKey.includes("sandbox") || apiKey.includes("test");
      const mayarBaseUrl = isSandbox ? "https://api.mayar.club" : "https://api.mayar.id";
      try {
        const verifyRes = await fetch(`${mayarBaseUrl}/hl/v1/invoice/${encodeURIComponent(String(invoiceId))}`, {
          method: "GET",
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (verifyRes.ok) {
          const invoiceData = (await verifyRes.json().catch(() => ({}))) as MayarInvoiceVerifyResponse;
          const rawApiStatus =
            typeof invoiceData?.data?.status === "string"
              ? invoiceData.data.status.toLowerCase()
              : invoiceData?.data?.status;
          if (rawApiStatus !== undefined && rawApiStatus !== null) {
            const isApiPaid =
              rawApiStatus === true || (typeof rawApiStatus === "string" && PAID_STATUSES.has(rawApiStatus));
            if (!isApiPaid) {
              console.warn(`Mayar API invoice ${invoiceId} reported unpaid status:`, rawApiStatus);
              return new Response(
                JSON.stringify({ message: "Status invoice di Mayar API belum lunas." }),
                { status: 400, headers: { "Content-Type": "application/json" } }
              );
            }
          }
        } else {
          console.warn(`Mayar API verification returned HTTP ${verifyRes.status} for ID ${invoiceId}, proceeding after token auth.`);
        }
      } catch (verifyErr: unknown) {
        const verifyMsg = verifyErr instanceof Error ? verifyErr.message : String(verifyErr);
        console.warn("Mayar API verification request error, proceeding after token auth:", verifyMsg);
      }
    }

    // Send securely to the Ruby on Rails backend provisioning endpoint
    const railsEndpoint = `${railsBackendUrl.replace(/\/+$/, "")}/enterprise/webhooks/mayar`;
    console.log(`Forwarding provisioning to Rails: ${railsEndpoint} for account: ${accountId}`);

    const railsResponse = await fetch(railsEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Conviq-Webhook-Token": webhookToken,
      },
      body: JSON.stringify({
        accountId: accountId,
        plan: cleanPlan,
        isSelfHosted: isSelfHosted === "true" || isSelfHosted === true,
        invoiceId: invoiceId || "N/A",
        email: email,
      }),
    });

    const railsData = (await railsResponse.json().catch(() => ({}))) as RailsProvisionResponse;

    if (!railsResponse.ok) {
      console.error(`Rails integration error (Status ${railsResponse.status}):`, JSON.stringify(railsData));
      // Even if Rails fails, we want to return 200 to Mayar so it doesn't keep retrying,
      // but we log it as an error for debugging.
      return new Response(
        JSON.stringify({
          message: "Webhook diterima dari Mayar, namun gagal memproses di server internal Conviq.",
          error: railsData.message || "Gagal menghubungi Rails.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log("Rails provisioning completed successfully:", JSON.stringify(railsData));

    return new Response(
      JSON.stringify({
        message: "Webhook Mayar berhasil diproses dan diteruskan ke Rails.",
        success: true,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Webhook internal error:", error);
    return new Response(
      JSON.stringify({ message: "Terjadi kesalahan internal pada webhook receiver.", error: errorMessage }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
