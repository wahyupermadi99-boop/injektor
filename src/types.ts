/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PartyData {
  nama: string;
  tempatLahir: string;
  tanggalLahir: string; // ISO YYYY-MM-DD
  tanggalLahirFormatted: string; // DD-MM-YYYY
  tanggalLahirIndo: string; // e.g., "01 Mei 1975"
  nik: string;
  agama: string;
  pendidikan: string;
  pekerjaan: string;
  jenisKelamin: "Laki-laki" | "Perempuan" | string;
  telepon: string;
  email: string;
  statusKawin: string;
  wargaNegara: string;
  alamatLengkap: string;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  kelurahan: string;
  dusun: string;
  rt: string;
  rw: string;
  statusPihak: "Penggugat" | "Tergugat" | "Pemohon" | "Termohon" | string;
  jenisPihak: "Perorangan" | "Badan Hukum" | string;
  namaBank: string;
  nomorRekening: string;
  namaRekening: string;
  jenisIdentitas?: string;
  statusAlamat?: string;
}

export interface ParseResponse {
  success: boolean;
  data?: PartyData;
  error?: string;
}
