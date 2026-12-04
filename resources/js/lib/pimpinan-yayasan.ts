export interface PimpinanMember {
    jabatanId: string;
    jabatanEn: string;
    nama: string;
    foto: string;
}

export const pembinaYayasan = {
    ketua: {
        jabatanId: 'Ketua Pembina',
        jabatanEn: 'Chair of Trustees',
        nama: 'Bahrul Hayat, S.Ag., M.Sos.',
        foto: '/images/pimpinan/bahrul-hayat.jpg',
    },
    anggota: {
        jabatanId: 'Anggota Pembina',
        jabatanEn: 'Board of Trustees Member',
        nama: 'Fahmi Ayatullah Assidqie, M.Sos.',
        foto: '/images/pimpinan/fahmi-ayatullah.jpg',
    },
};

export const pengawasYayasan = {
    ketua: {
        jabatanId: 'Ketua Pengawas',
        jabatanEn: 'Chief Supervisor',
        nama: 'Ali Nurdin',
        foto: '/images/pimpinan/ali-nurdin.jpg',
    },
    anggota: [
        {
            jabatanId: 'Anggota Pengawas',
            jabatanEn: 'Supervisory Board Member',
            nama: 'Cucum Sumiati, S.P.',
            foto: '/images/pimpinan/cucum-sumiati.jpg',
        },
        {
            jabatanId: 'Anggota Pengawas',
            jabatanEn: 'Supervisory Board Member',
            nama: 'Moh Latip',
            foto: '/images/pimpinan/moh-latip.jpg',
        },
    ],
};

export const pimpinanBidangYayasan = {
    pendidikan: {
        jabatanId: 'Ketua Bidang Pendidikan',
        jabatanEn: 'Head of Education',
        nama: 'Hindun Purnama',
        foto: '/images/pimpinan/hindun-purnama.jpg',
    },
    keagamaan: {
        jabatanId: 'Ketua Bidang Keagamaan',
        jabatanEn: 'Head of Religious Affairs',
        nama: 'Siti Solihah',
        foto: '/images/pimpinan/siti-solihah.jpg',
    },
    kemanusiaan: {
        jabatanId: 'Ketua Bidang Kemanusiaan',
        jabatanEn: 'Head of Humanitarian Affairs',
        nama: 'Vivi Ratnawati',
        foto: '/images/pimpinan/vivi-ratnawati.jpg',
    },
    ekonomi: {
        jabatanId: 'Ketua Bidang Pengembangan Ekonomi',
        jabatanEn: 'Head of Economic Development',
        nama: 'Sri Amelia Rahayu',
        foto: '/images/pimpinan/sri-amelia-rahayu.jpg',
    },
};

export const pengurusYayasanSections: {
    judulId: string;
    judulEn: string;
    anggota: PimpinanMember[];
}[] = [
    {
        judulId: 'Pengurus Inti Yayasan',
        judulEn: 'Core Foundation Board',
        anggota: [
            {
                jabatanId: 'Ketua Yayasan',
                jabatanEn: 'Foundation Chair',
                nama: 'Nina Mahdiah, S.Ag., M.Sos.',
                foto: '/images/pimpinan/ketua.jpg?v=2',
            },
            {
                jabatanId: 'Sekretaris Yayasan',
                jabatanEn: 'Foundation Secretary',
                nama: 'Juaningsih',
                foto: '/images/pimpinan/sekretaris.jpg',
            },
            {
                jabatanId: 'Bendahara Yayasan',
                jabatanEn: 'Foundation Treasurer',
                nama: 'Dewi Yulia',
                foto: '/images/pimpinan/bendahara.jpg',
            },
        ],
    },
    {
        judulId: 'Bidang Pendidikan',
        judulEn: 'Education Division',
        anggota: [
            pimpinanBidangYayasan.pendidikan,
            {
                jabatanId: 'Sekretaris Bidang Pendidikan',
                jabatanEn: 'Secretary of the Education Division',
                nama: 'Tanti Susana',
                foto: '/images/pimpinan/tanti-susana.jpg',
            },
            {
                jabatanId: 'Bendahara Bidang Pendidikan',
                jabatanEn: 'Treasurer of the Education Division',
                nama: 'Sukmayani',
                foto: '/images/pimpinan/sukmayani.jpg',
            },
        ],
    },
    {
        judulId: 'Bidang Keagamaan',
        judulEn: 'Religious Division',
        anggota: [
            pimpinanBidangYayasan.keagamaan,
            {
                jabatanId: 'Sekretaris Bidang Keagamaan',
                jabatanEn: 'Secretary of the Religious Division',
                nama: 'Rosmiati',
                foto: '/images/pimpinan/rosmiati.jpg',
            },
            {
                jabatanId: 'Bendahara Bidang Keagamaan',
                jabatanEn: 'Treasurer of the Religious Division',
                nama: 'Nani Suharni',
                foto: '/images/pimpinan/nani-suharni.jpg',
            },
        ],
    },
    {
        judulId: 'Bidang Kemanusiaan',
        judulEn: 'Humanitarian Division',
        anggota: [
            pimpinanBidangYayasan.kemanusiaan,
            {
                jabatanId: 'Sekretaris Bidang Kemanusiaan',
                jabatanEn: 'Secretary of the Humanitarian Division',
                nama: 'Erlyn Permanasari',
                foto: '/images/pimpinan/erlyn-permanasari.jpg',
            },
            {
                jabatanId: 'Bendahara Bidang Kemanusiaan',
                jabatanEn: 'Treasurer of the Humanitarian Division',
                nama: 'Kiki Sukiah',
                foto: '/images/pimpinan/kiki-sukiah.jpg',
            },
        ],
    },
    {
        judulId: 'Bidang Pengembangan Ekonomi',
        judulEn: 'Economic Development Division',
        anggota: [
            pimpinanBidangYayasan.ekonomi,
            {
                jabatanId: 'Sekretaris Bidang Pengembangan Ekonomi',
                jabatanEn: 'Secretary of the Economic Development Division',
                nama: 'Farida',
                foto: '/images/pimpinan/farida.jpg',
            },
            {
                jabatanId: 'Bendahara Bidang Pengembangan Ekonomi',
                jabatanEn: 'Treasurer of the Economic Development Division',
                nama: 'Marwiyah',
                foto: '/images/pimpinan/marwiyah.jpg',
            },
        ],
    },
    {
        judulId: 'Kesekretariatan',
        judulEn: 'Secretariat',
        anggota: [
            {
                jabatanId: 'Staf Kesekretariatan',
                jabatanEn: 'Secretariat Staff',
                nama: 'Mariam',
                foto: '/images/pimpinan/mariam.jpg',
            },
        ],
    },
];

export const humasMultimediaYayasan: PimpinanMember[] = [
    {
        jabatanId: 'Humas',
        jabatanEn: 'Public Relations',
        nama: 'Panji Yusup',
        foto: '/images/pimpinan/panji-yusup.jpg',
    },
    {
        jabatanId: 'Multimedia',
        jabatanEn: 'Multimedia',
        nama: 'Budi Mulyana, S.Pd., M.M.',
        foto: '/images/pimpinan/budi-mulyana.jpg',
    },
];
