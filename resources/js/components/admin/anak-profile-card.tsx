import { formatTanggalIndo, getInitials } from '@/pages/admin/anak-yatim/types';

interface AnakProfileCardProps {
    namaLengkap: string;
    statusSantunan: 'menerima' | 'menunggu';
    jenjang: string;
    kelurahan: string;
    photoUrl?: string | null;
    isPdfPhoto?: boolean;
    createdAt?: string | null;
    pembuatName?: string | null;
}

export function AnakProfileCard({
    namaLengkap,
    statusSantunan,
    jenjang,
    kelurahan,
    photoUrl = null,
    isPdfPhoto = false,
    createdAt = null,
    pembuatName = null,
}: AnakProfileCardProps) {
    const isMenerima = statusSantunan === 'menerima';

    return (
        <aside className="rounded-2xl border border-[#e4eaec] bg-white p-5 shadow-2xs">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-xl border border-[#e4eaec] bg-[#e8f8fa]">
                {photoUrl && !isPdfPhoto ? (
                    <img
                        src={photoUrl}
                        alt={namaLengkap || 'Foto Anak Binaan'}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#e8f8fa] via-[#f2fbfc] to-[#d9f3f7] p-6 text-center">
                        <div className="flex size-20 items-center justify-center rounded-full bg-white text-2xl font-bold text-[#087f8c] shadow-xs">
                            {getInitials(namaLengkap)}
                        </div>
                        <span className="text-xs font-medium text-[#087f8c]/80">
                            {isPdfPhoto
                                ? 'Foto tersimpan dalam format PDF'
                                : 'Foto belum diunggah'}
                        </span>
                    </div>
                )}
            </div>

            <div className="mt-5">
                <h2 className="text-lg leading-snug font-bold text-slate-800">
                    {namaLengkap || 'Nama Anak Binaan'}
                </h2>

                <div className="mt-2.5">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            isMenerima
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                        }`}
                    >
                        <span
                            className={`size-1.5 rounded-full ${
                                isMenerima ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                        />
                        {isMenerima ? 'Menerima Santunan' : 'Menunggu Santunan'}
                    </span>
                </div>

                <div className="mt-4 space-y-3 border-t border-[#f0f4f5] pt-4 text-sm">
                    <div>
                        <span className="block text-xs text-slate-400">
                            Jenjang pendidikan
                        </span>
                        <span className="mt-0.5 block font-semibold text-slate-800">
                            {jenjang || '-'}
                        </span>
                    </div>

                    <div>
                        <span className="block text-xs text-slate-400">
                            Kelurahan domisili
                        </span>
                        <span className="mt-0.5 block font-semibold text-slate-800">
                            {kelurahan ? `Kel. ${kelurahan}` : '-'}
                        </span>
                    </div>
                </div>

                {(createdAt || pembuatName) && (
                    <p className="mt-4 border-t border-[#f0f4f5] pt-3.5 text-[11px] leading-relaxed text-slate-400">
                        Ditambahkan{' '}
                        {createdAt ? formatTanggalIndo(createdAt) : ''}
                        {pembuatName ? ` oleh ${pembuatName}` : ''}.
                    </p>
                )}
            </div>
        </aside>
    );
}
