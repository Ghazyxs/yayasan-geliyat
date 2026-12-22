<?php

namespace App\Mail;

use App\Models\Donasi;
use App\Support\DonasiLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DonasiPendingMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Donasi $donasi) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Menunggu Pembayaran Donasi {$this->donasi->kode_donasi} - Yayasan Geliyat",
        );
    }

    public function content(): Content
    {
        $link = DonasiLink::issue($this->donasi);
        $expiresAt = $this->donasi->effectiveExpiresAt();
        $batasWaktu = $expiresAt
            ? $expiresAt->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB'
            : '-';

        return new Content(
            view: 'emails.donasi-pending',
            with: [
                'donasi' => $this->donasi,
                'invoiceUrl' => $link->invoiceUrl(),
                'linkDeadline' => $link->deadlineLabel(),
                'nominalFormatted' => 'Rp '.number_format((int) $this->donasi->nominal, 0, ',', '.'),
                'batasWaktu' => $batasWaktu,
            ],
        );
    }
}
