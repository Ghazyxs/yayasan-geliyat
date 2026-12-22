<?php

namespace App\Mail;

use App\Support\DonasiLink;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class DonasiLinkMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public DonasiLink $link) {}

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Tautan baru untuk invoice donasi Anda | Yayasan Geliyat',
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        return new Content(
            view: 'emails.donasi-link',
        );
    }
}
