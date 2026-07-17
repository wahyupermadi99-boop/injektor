/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TextTemplate {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const TEXT_TEMPLATES: TextTemplate[] = [
  {
    id: "fatimahtus",
    label: "Fatimahtus (Contoh Utama)",
    description: "Format lengkap dengan RT/RW, Dusun, Kecamatan, nomor telepon, dan email.",
    text: "FATIMAHTUS binti NURALI, tempat tanggal lahir: Surabaya, 01 Mei 1975, NIK 3578084188710005, agama Islam, pendidikan SLTP, pekerjaan Tidak Bekerja, tempat tinggal di Dusun Celengan RT 01 RW 04 Desa Tulungrejo Kecamatan Gandusari Kabupaten Blitar, (082138598961 / fatimahtus6768f@gmail.com), sebagai Penggugat;"
  },
  {
    id: "bambang",
    label: "Bambang Sudarmono (Format Ringkas)",
    description: "Pria (bin), alamat perkotaan tanpa RT/RW eksplisit, status Tergugat.",
    text: "BAMBANG SUDARMONO bin WIDODO, lahir di Malang, 12 Desember 1980, NIK 3573011212800002, beragama Kristen, pendidikan terakhir SLTA, bekerja sebagai Wiraswasta, bertempat tinggal di Jalan Mawar No. 45 Kelurahan Lowokwaru Kecamatan Lowokwaru Kota Malang, No. HP: 081234567890, email: bambang.sudar@gmail.com, sebagai Tergugat;"
  },
  {
    id: "hartini",
    label: "Hartini (Format Cerai)",
    description: "Alamat lengkap pedesaan dengan status Pemohon.",
    text: "HARTINI binti SUPRAPTO, tempat/tanggal lahir: Blitar, 15 Agustus 1988, NIK 3505111508880003, agama Islam, pendidikan SD, pekerjaan Mengurus Rumah Tangga, tempat kediaman di RT 03 RW 01 Dusun Krajan Desa Karangsono Kecamatan Kanigoro Kabupaten Blitar, (085736123456 / hartini_blitar@yahoo.com), sebagai Pemohon;"
  }
];
