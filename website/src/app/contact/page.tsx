import type { Metadata } from "next";
import Link from "next/link";
import { Mail, CreditCard, Github, ArrowRight } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Hubungi Kami",
  description:
    "Hubungi tim Enterprise, Sales, atau Billing Conviq untuk konsultasi deployment, lisensi self-hosted, dan kemitraan.",
};

const contactChannels = [
  {
    icon: Mail,
    title: "Enterprise & Sales",
    description: "Konsultasi paket Enterprise, SSO/SAML, dan onboarding tim berskala besar.",
    label: "hello@conviq.id",
    href: "mailto:hello@conviq.id",
    external: false,
  },
  {
    icon: CreditCard,
    title: "Billing & Pembayaran",
    description: "Bantuan invoice Mayar.id, aktivasi lisensi self-hosted, dan faktur pajak.",
    label: "billing@conviq.id",
    href: "mailto:billing@conviq.id",
    external: false,
  },
  {
    icon: Github,
    title: "Teknis & Open-Source",
    description: "Diskusi arsitektur, pelaporan bug, atau kontribusi kode sumber Conviq.",
    label: "ridloabelian/conviq",
    href: "https://github.com/ridloabelian/conviq",
    external: true,
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white pt-32 pb-20 px-6">
      <div className="mx-auto max-w-5xl">
        <div className="text-center mb-14">
          <span className="inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary mb-5">
            Hubungi Kami
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-secondary sm:text-5xl">
            Diskusikan Kebutuhan{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Customer Support
            </span>{" "}
            Anda
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            Tim kami siap membantu perencanaan paket Enterprise, deployment self-hosted, hingga integrasi WhatsApp dan AI untuk bisnis Anda.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 mb-12">
          {contactChannels.map((channel) => {
            const Icon = channel.icon;
            return (
              <div
                key={channel.title}
                className="rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-primary/40"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold text-secondary">{channel.title}</h2>
                <p className="mt-2 text-sm text-muted leading-relaxed">{channel.description}</p>
                <a
                  href={channel.href}
                  target={channel.external ? "_blank" : undefined}
                  rel={channel.external ? "noopener noreferrer" : undefined}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark"
                >
                  {channel.label}
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border bg-surface p-8 sm:p-10">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-secondary">Kirim Pesan ke Tim Sales</h2>
              <p className="mt-1 text-sm text-muted">
                Isi detail kebutuhan Anda untuk menyiapkan email terstruktur ke tim kami.
              </p>
            </div>
            <Link
              href="/pricing"
              className="text-sm font-semibold text-primary hover:text-primary-dark"
            >
              Lihat Paket & Harga →
            </Link>
          </div>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
