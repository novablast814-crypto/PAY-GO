import React from 'react';
import { useRouter } from '../lib/router.tsx';

export function NotFoundPage() {
  const { navigate } = useRouter();
  return (
    <div className="max-w-[720px] mx-auto px-4 py-24 text-center">
      <div className="font-mono text-5xl font-bold text-[#00B2FF]">404</div>
      <h1 className="font-display font-extrabold text-2xl text-white mt-3">
        Halaman Tidak Ditemukan
      </h1>
      <p className="text-sm text-[#9AA7AD] mt-2">
        Alamat yang Anda buka tidak tersedia atau telah dipindahkan.
      </p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mt-6 px-5 py-2.5 rounded-xl bg-[#00B2FF] hover:bg-[#26C0FF] text-[#161A1C] font-display font-bold text-sm cursor-pointer"
      >
        Kembali ke Beranda
      </button>
    </div>
  );
}

export function InfoLegalPage({
  type,
  brandName,
}: {
  type: 'panduan' | 'terms' | 'privacy' | 'about' | 'refund';
  brandName: string;
}) {
  const { navigate } = useRouter();

  const contentMap = {
    panduan: {
      title: `Panduan & FAQ ${brandName}`,
      sections: [
        {
          h: '1. Alur Transaksi Tanpa Akun (Pay-Go)',
          p: `${brandName} melayani pembelian pulsa, paket data, top-up game, saldo e-wallet, dan tagihan PPOB tanpa pendaftaran akun ataupun deposit saldo. Anda cukup membayar sesuai nominal transaksi yang dipesan.`,
        },
        {
          h: '2. Langkah Pemesanan',
          p: 'Pilih layanan dari beranda atau menu kategori → masukkan nomor HP atau ID akun yang diminta → pilih nominal → lengkapi nama dan nomor WhatsApp aktif → klik Pesan via WhatsApp.',
        },
        {
          h: '3. Konfirmasi & Pembayaran Manual',
          p: 'Admin akan membalas pesan WhatsApp Anda dengan daftar rekening bank atau QRIS resmi. Setelah transfer dan mengirim bukti bayar di chat, admin memverifikasi lalu memproses pesanan ke server.',
        },
      ],
    },
    terms: {
      title: 'Syarat Penggunaan & Penjualan',
      sections: [
        {
          h: 'Ketepatan Data Tujuan',
          p: 'Pembeli bertanggung jawab memastikan nomor HP, User ID, Zone ID, maupun ID Pelanggan yang dimasukkan sudah benar sebelum mengirim pesanan. Transaksi yang sudah sukses ke ID yang salah tidak dapat dibatalkan.',
        },
        {
          h: 'Batas Waktu Pembayaran',
          p: 'Pesanan yang tidak dibayar melewati batas waktu konfirmasi akan berstatus Kedaluwarsa secara otomatis.',
        },
      ],
    },
    privacy: {
      title: 'Kebijakan Privasi',
      sections: [
        {
          h: 'Penggunaan Data',
          p: 'Nama, nomor WhatsApp, dan data tujuan pesanan hanya disimpan di server kami untuk memproses transaksi, pengiriman struk, dan layanan purnajual.',
        },
        {
          h: 'Keamanan Akses',
          p: 'Riwayat pesanan hanya dapat diakses melalui tautan bertoken unik atau kombinasi Kode Order dan Nomor WhatsApp yang cocok.',
        },
      ],
    },
    about: {
      title: `Tentang ${brandName}`,
      sections: [
        {
          h: 'Layanan PPOB Cepat & Transparan',
          p: `${brandName} hadir untuk memudahkan pengisian ulang pulsa, kuota data, top-up game, saldo e-wallet, serta pembayaran tagihan rumah tangga secara langsung dengan dukungan admin responsif lewat WhatsApp.`,
        },
      ],
    },
    refund: {
      title: 'Kebijakan Pengembalian Dana (Refund)',
      sections: [
        {
          h: 'Transaksi Gagal Setelah Pembayaran',
          p: 'Apabila pembayaran Anda telah diterima dan diverifikasi oleh admin namun pengisian gagal di sisi operator/supplier, pesanan akan ditandai Perlu Refund dan dana dikembalikan 100% ke rekening/e-wallet asal.',
        },
      ],
    },
  }[type];

  return (
    <div className="max-w-[860px] mx-auto px-4 md:px-6 py-10">
      <h1 className="font-display font-extrabold text-2xl md:text-3xl text-white mb-6">
        {contentMap.title}
      </h1>
      <div className="bg-[#232A2D] border border-[#38434A] rounded-2xl p-6 space-y-6">
        {contentMap.sections.map((sec) => (
          <div key={sec.h}>
            <h2 className="font-display font-bold text-base text-white">{sec.h}</h2>
            <p className="text-sm text-[#CBD5DC] mt-1.5 leading-relaxed">{sec.p}</p>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mt-6 text-sm font-semibold text-[#00B2FF] hover:underline cursor-pointer"
      >
        ← Kembali ke Beranda
      </button>
    </div>
  );
}
