<?php

namespace App\Mail;

use App\Models\Donasi;
use App\Support\DonasiLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DonasiInvoiceMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Donasi $donasi) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Bukti Invoice Donasi {$this->donasi->kode_donasi} - Yayasan Geliyat",
        );
    }

    public function content(): Content
    {
        $link = DonasiLink::issue($this->donasi);
        $waktu = $this->donasi->paid_at ?? $this->donasi->verified_at ?? now();
        $waktuBayar = $waktu->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB';

        return new Content(
            view: 'emails.donasi-invoice',
            with: [
                'donasi' => $this->donasi,
                'invoiceUrl' => $link->invoiceUrl(),
                'linkDeadline' => $link->deadlineLabel(),
                'nominalFormatted' => 'Rp '.number_format((int) $this->donasi->nominal, 0, ',', '.'),
                'waktuBayar' => $waktuBayar,
                'metodeLabel' => $this->donasi->formatPaymentMethodLabel(),
            ],
        );
    }
}
