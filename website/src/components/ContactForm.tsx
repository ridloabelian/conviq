"use client";

import { useState } from "react";
import { Send, CheckCircle2 } from "lucide-react";

const topicOptions = [
  "Paket Enterprise (Cloud)",
  "Paket Enterprise (Self-Hosted)",
  "Demo Produk & Migrasi",
  "Kemitraan & Integrasi Kustom",
];

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [topic, setTopic] = useState(topicOptions[0]);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = `[Conviq Sales] ${topic} - ${company || name}`;
    const body = [
      `Nama: ${name}`,
      `Email: ${email}`,
      `Perusahaan: ${company || "-"}`,
      `Topik: ${topic}`,
      "",
      "Pesan:",
      message,
    ].join("\n");

    const mailtoUrl = `mailto:hello@conviq.id?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoUrl;
    setSubmitted(true);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {submitted && (
        <div className="flex items-start gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-secondary">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent-dark" />
          <div>
            <p className="font-semibold">Aplikasi email Anda sedang dibuka.</p>
            <p className="mt-1 text-muted">
              Jika aplikasi email tidak terbuka otomatis, kirim pesan langsung ke{" "}
              <a href="mailto:hello@conviq.id" className="font-medium text-primary hover:underline">
                hello@conviq.id
              </a>
              .
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-secondary">
            Nama Lengkap
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Budi Santoso"
            className="w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-secondary placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-secondary">
            Email Bisnis
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="budi@perusahaan.id"
            className="w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-secondary placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-company" className="mb-1.5 block text-sm font-medium text-secondary">
            Nama Perusahaan
          </label>
          <input
            id="contact-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="PT Maju Bersama"
            className="w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-secondary placeholder:text-muted/60 focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="contact-topic" className="mb-1.5 block text-sm font-medium text-secondary">
            Kebutuhan Utama
          </label>
          <select
            id="contact-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-secondary focus:border-primary focus:outline-none"
          >
            {topicOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-secondary">
          Detail Kebutuhan
        </label>
        <textarea
          id="contact-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ceritakan jumlah agen, channel yang digunakan (WhatsApp, Email, Live Chat), atau target deployment Anda..."
          className="w-full rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-secondary placeholder:text-muted/60 focus:border-primary focus:outline-none"
        />
      </div>

      <button
        type="submit"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md shadow-primary/20 transition-colors hover:bg-primary-dark cursor-pointer sm:w-auto"
      >
        <Send className="h-4 w-4" />
        Kirim ke Tim Sales
      </button>
    </form>
  );
}
