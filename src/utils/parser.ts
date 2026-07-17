/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PartyData } from "../types";

const indonesianMonths: { [key: string]: string } = {
  januari: "01", jan: "01",
  februari: "02", pebruari: "02", feb: "02",
  maret: "03", mar: "03",
  april: "04", apr: "04",
  mei: "05", may: "05",
  juni: "06", jun: "06",
  juli: "07", jul: "07",
  agustus: "08", agt: "08", agu: "08",
  september: "09", sep: "09",
  oktober: "10", okt: "10",
  november: "11", nopember: "11", nov: "11",
  desember: "12", des: "12"
};

const fullMonthNames: { [key: string]: string } = {
  "01": "Januari",
  "02": "Februari",
  "03": "Maret",
  "04": "April",
  "05": "Mei",
  "06": "Juni",
  "07": "Juli",
  "08": "Agustus",
  "09": "September",
  "10": "Oktober",
  "11": "November",
  "12": "Desember"
};

function formatEducation(raw: string): string {
  if (!raw) return "";
  const normalized = raw.trim().toUpperCase();
  if (/\bSD\b|\bSEKOLAH DASAR\b/i.test(normalized)) {
    return "Sekolah Dasar";
  }
  if (/\bSMP\b|\bSLTP\b|SEKOLAH.*PERTAMA/i.test(normalized)) {
    return "Sekolah Lanjut Tingkat Pertama";
  }
  if (/\bSMA\b|\bSLTA\b|\bSMK\b|\bSMU\b|\bMAN\b|SEKOLAH.*ATAS/i.test(normalized)) {
    return "Sekolah Lanjut Tingkat Atas";
  }
  if (/\bD1\b|\bD-1\b|\bD\s+I\b/i.test(normalized)) {
    return "Diploma 1";
  }
  if (/\bD2\b|\bD-2\b|\bD\s+II\b/i.test(normalized)) {
    return "Diploma 2";
  }
  if (/\bD3\b|\bD-3\b|\bD\s+III\b|\bAMD\b/i.test(normalized)) {
    return "Diploma 3";
  }
  if (/\bD4\b|\bD-4\b|\bD\s+IV\b/i.test(normalized)) {
    return "Diploma 4";
  }
  if (/\bS1\b|\bS-1\b|\bS\s+I\b|\bSARJANA\b/i.test(normalized)) {
    return "Strata 1";
  }
  if (/\bS2\b|\bS-2\b|\bS\s+II\b|\bMAGISTER\b/i.test(normalized)) {
    return "Strata 2";
  }
  if (/\bS3\b|\bS-3\b|\bS\s+III\b|\bDOKTOR\b/i.test(normalized)) {
    return "Strata 3";
  }
  return raw;
}

export function removePunctuation(str: string): string {
  if (!str) return "";
  const clean = str.replace(/[^a-zA-Z0-9\s]/g, " ");
  return clean.replace(/\s+/g, " ").trim();
}

export function parsePartyText(text: string): PartyData {
  const cleanedText = text.trim();

  // 1. Extract Nama Lengkap
  // Usually starts at the beginning up to first comma (or up to "tempat tanggal lahir" / "lahir di" / "NIK")
  let nama = "";
  const nameEndMatch = cleanedText.match(/^(.*?)(?:,\s*(?:tempat tanggal lahir|tempat\/tanggal lahir|lahir di|NIK|agama|beragama|umur|umur\s*\d|binti|bin\s+[A-Z]|$))/i);
  if (nameEndMatch) {
    nama = nameEndMatch[1].trim();
  } else {
    const firstCommaIndex = cleanedText.indexOf(",");
    if (firstCommaIndex !== -1) {
      nama = cleanedText.substring(0, firstCommaIndex).trim();
    } else {
      nama = cleanedText;
    }
  }

  // Determine Gender based on binti / bin or other markers
  let jenisKelamin = "Laki-laki"; // Default
  if (/\bbinti\b/i.test(nama) || /\bperempuan\b/i.test(cleanedText)) {
    jenisKelamin = "Perempuan";
  } else if (/\bbin\b/i.test(nama) || /\blaki-laki\b/i.test(cleanedText) || /\blaki\s+laki\b/i.test(cleanedText)) {
    jenisKelamin = "Laki-laki";
  }

  // 2. Extract NIK (16 digits)
  let nik = "";
  const nikMatch = cleanedText.match(/NIK\s*:?\s*(\d{16})/i);
  if (nikMatch) {
    nik = nikMatch[1];
  } else {
    // Fallback search for any 16 digit number
    const genericNikMatch = cleanedText.match(/\b\d{16}\b/);
    if (genericNikMatch) {
      nik = genericNikMatch[0];
    }
  }

  // 3. Tempat dan Tanggal Lahir
  let tempatLahir = "";
  let tanggalLahirFormatted = "";
  let tanggalLahir = "";
  let tanggalLahirIndo = "";

  // Pattern for "tempat tanggal lahir: Surabaya, 01 Mei 1975" or "tempat/tanggal lahir: Blitar, 15 Agustus 1988"
  // or "lahir di Malang, 12 Desember 1980"
  const birthMatch = cleanedText.match(/(?:tempat tanggal lahir|tempat\/tanggal lahir|lahir di|tempat dan tanggal lahir)\s*:?\s*([a-zA-Z\s]+?),\s*(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/i);
  
  if (birthMatch) {
    tempatLahir = birthMatch[1].trim();
    const day = birthMatch[2].padStart(2, "0");
    const monthStr = birthMatch[3].toLowerCase();
    const year = birthMatch[4];
    
    const monthNum = indonesianMonths[monthStr] || "01";
    tanggalLahirFormatted = `${day}-${monthNum}-${year}`;
    tanggalLahir = `${year}-${monthNum}-${day}`;
    tanggalLahirIndo = `${day} ${fullMonthNames[monthNum]} ${year}`;
  } else {
    // Simpler fallback for birth place
    const placeMatch = cleanedText.match(/(?:tempat lahir|lahir di)\s*:?\s*([a-zA-Z\s]+?)(?:,|\s+tanggal|$)/i);
    if (placeMatch) {
      tempatLahir = placeMatch[1].trim();
    }
  }

  // 4. Agama
  let agama = "";
  const agamaMatch = cleanedText.match(/(?:agama|beragama)\s*:?\s*([a-zA-Z]+)/i);
  if (agamaMatch) {
    const matchedAgama = agamaMatch[1].trim();
    // Capitalize first letter
    agama = matchedAgama.charAt(0).toUpperCase() + matchedAgama.slice(1).toLowerCase();
  }

  // 5. Pendidikan
  let pendidikan = "";
  const pendidikanMatch = cleanedText.match(/(?:pendidikan terakhir|pendidikan)\s*:?\s*([a-zA-Z0-9\s\.\-]+?)(?=\s*(?:,|;|\bpekerjaan\b|\bbekerja\b|\btempat\b|\balamat\b|\bagama\b|\bnik\b|\btelepon\b|\bemail\b|\bsebagai\b|\(|$))/i);
  if (pendidikanMatch) {
    pendidikan = formatEducation(pendidikanMatch[1].trim());
  }

  // 6. Pekerjaan
  let pekerjaan = "";
  const pekerjaanMatch = cleanedText.match(/(?:pekerjaan|bekerja sebagai|bekerja)\s*:?\s*([a-zA-Z0-9\s\.\-\/]+?)(?=\s*(?:,|;|\btempat tinggal\b|\btempat kediaman\b|\bbertempat tinggal\b|\bkediaman\b|\balamat\b|\bagama\b|\bnik\b|\btelepon\b|\bemail\b|\bsebagai\b|\(|$))/i);
  if (pekerjaanMatch) {
    pekerjaan = pekerjaanMatch[1].trim();
  }

  // 7. No Telepon / HP & Email
  let telepon = "";
  let email = "";

  // Contact matching like (082138598961 / fatimahtus6768f@gmail.com)
  const contactGroupMatch = cleanedText.match(/\(([^)]+)\)/);
  if (contactGroupMatch) {
    const inner = contactGroupMatch[1];
    const parts = inner.split("/");
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes("@")) {
        email = trimmed;
      } else if (/\d+/.test(trimmed)) {
        telepon = trimmed.replace(/[^0-9]/g, ""); // Keep only numbers
      }
    }
  }

  // Specific single matches for backup
  if (!telepon) {
    const telMatch = cleanedText.match(/(?:No\.?\s*HP|telepon|hp|telp)\s*:?\s*([0-9\-\s\+]+)/i);
    if (telMatch) {
      telepon = telMatch[1].trim().replace(/[^0-9]/g, "");
    } else {
      // Look for any standard Indonesian mobile pattern like 08xxxxxxxxxx
      const genericTelMatch = cleanedText.match(/\b08\d{8,11}\b/);
      if (genericTelMatch) {
        telepon = genericTelMatch[0];
      }
    }
  }

  if (!email) {
    const emailMatch = cleanedText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) {
      email = emailMatch[0];
    }
  }

  // 8. Alamat Lengkap & Sub-alamat
  let alamatLengkap = "";
  let provinsi = "";
  let kabupaten = "";
  let kecamatan = "";
  let kelurahan = "";
  let dusun = "";
  let rt = "";
  let rw = "";

  const addressMatch = cleanedText.match(/(?:tempat tinggal di|tempat kediaman di|bertempat tinggal di|berkediaman di|alamat)\s*(?:tempat tinggal|tempat kediaman|bertempatan tinggal|berkediaman|di)?\s*:?\s*([\s\S]+?)(?=\s*(?:\(|(?:No\.?\s*HP|telepon|hp|telp|email|sebagai|disebut)\b|;|$))/i);
  if (addressMatch) {
    alamatLengkap = addressMatch[1].trim();
    
    // Parse sub-components from raw address
    // RT
    const rtMatch = alamatLengkap.match(/RT\s*(\d+)/i);
    if (rtMatch) rt = rtMatch[1].padStart(2, "0");

    // RW
    const rwMatch = alamatLengkap.match(/RW\s*(\d+)/i);
    if (rwMatch) rw = rwMatch[1].padStart(2, "0");

    // Desa / Kelurahan
    const desaMatch = alamatLengkap.match(/(?:Desa|Kelurahan|Kel\.|Desa\/Kelurahan)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (desaMatch) {
      kelurahan = desaMatch[1].trim();
    }

    // Kecamatan
    const kecMatch = alamatLengkap.match(/(?:Kecamatan|Kec\.)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (kecMatch) {
      kecamatan = kecMatch[1].trim();
    }

    // Kabupaten / Kota
    const kabMatch = alamatLengkap.match(/(?:Kabupaten|Kab\.|Kota|Kodya)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (kabMatch) {
      const matchedText = kabMatch[0].toLowerCase();
      const name = kabMatch[1].trim();
      const formattedName = name.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      if (matchedText.includes('kab')) {
        kabupaten = "Kabupaten " + formattedName;
      } else {
        kabupaten = "Kota " + formattedName;
      }
    } else {
      // Check for common cities directly in the address text
      if (/Blitar/i.test(alamatLengkap)) kabupaten = "Kabupaten Blitar";
      else if (/Malang/i.test(alamatLengkap)) kabupaten = "Kabupaten Malang";
      else if (/Surabaya/i.test(alamatLengkap)) kabupaten = "Kota Surabaya";
    }

    // Dusun / Jalan
    const dusunMatch = alamatLengkap.match(/(?:Dusun|Jalan|Jl\.)\s*([a-zA-Z0-9\s]+?)(?=\s*(?:RT|RW|Desa|Kelurahan|Kecamatan|$))/i);
    if (dusunMatch) {
      dusun = dusunMatch[1].trim();
    } else {
      // If we couldn't match Dusun or Jalan with keyword, take whatever is before RT/RW/Desa/Kelurahan
      const preRtMatch = alamatLengkap.match(/^([^,]+?)(?=\s*(?:RT|RW|Desa|Kelurahan|Kecamatan))/i);
      if (preRtMatch) {
        dusun = preRtMatch[1].trim();
      }
    }

    // Provinsi
    const provMatch = alamatLengkap.match(/(?:Provinsi|Prov\.)\s*([a-zA-Z\s]+?)(?=\s*(?:Kabupaten|Kota|RT|RW|$))/i);
    if (provMatch) {
      provinsi = provMatch[1].trim();
    }
  }

  // Fallback global search for Kabupaten/Kecamatan/Kelurahan if missing or empty
  if (!kabupaten) {
    const kabGlobalMatch = cleanedText.match(/(?:Kabupaten|Kab\.|Kota|Kodya)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (kabGlobalMatch) {
      const typeStr = kabGlobalMatch[0].toLowerCase();
      const name = kabGlobalMatch[1].trim();
      const formattedName = name.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      if (typeStr.includes('kab')) {
        kabupaten = "Kabupaten " + formattedName;
      } else {
        kabupaten = "Kota " + formattedName;
      }
    }
  }
  if (!kecamatan) {
    const kecGlobalMatch = cleanedText.match(/(?:Kecamatan|Kec\.)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (kecGlobalMatch) {
      kecamatan = kecGlobalMatch[1].trim();
    }
  }
  if (!kelurahan) {
    const desaGlobalMatch = cleanedText.match(/(?:Desa|Kelurahan|Kel\.|Desa\/Kelurahan)\s*:?\s*([^,.\n\s();]+(?:\s+[^,.\n\s();]+)*)/i);
    if (desaGlobalMatch) {
      kelurahan = desaGlobalMatch[1].trim();
    }
  }

  if (!provinsi) {
    const provinces = [
      "Aceh", "Bali", "Banten", "Bengkulu", "Gorontalo", "Jakarta", "Jambi", 
      "Jawa Barat", "Jawa Tengah", "Jawa Timur", "Kalimantan Barat", "Kalimantan Selatan", 
      "Kalimantan Tengah", "Kalimantan Timur", "Kalimantan Utara", "Kepulauan Bangka Belitung", 
      "Kepulauan Riau", "Lampung", "Maluku", "Maluku Utara", "Nusa Tenggara Barat", 
      "Nusa Tenggara Timur", "Papua", "Papua Barat", "Riau", "Sulawesi Barat", 
      "Sulawesi Selatan", "Sulawesi Tengah", "Sulawesi Tenggara", "Sulawesi Utara", 
      "Sumatera Barat", "Sumatera Selatan", "Sumatera Utara", "Yogyakarta"
    ];
    const textToSearch = alamatLengkap || cleanedText;
    for (const p of provinces) {
      if (new RegExp(p, "i").test(textToSearch)) {
        provinsi = p;
        break;
      }
    }
    if (!provinsi) {
      provinsi = "Jawa Timur"; // Sensible default
    }
  }

  // 9. Status Pihak (Penggugat / Tergugat / Pemohon / Termohon)
  let statusPihak = "Penggugat"; // Default
  const statusMatch = cleanedText.match(/(?:status peran pihak|status pihak|peran pihak|sebagai|disebut\s+sebagai|disebut)\s*:?\s*([a-zA-Z\-]+)/i);
  if (statusMatch) {
    const val = statusMatch[1].toLowerCase();
    statusPihak = val.charAt(0).toUpperCase() + val.slice(1);
  } else {
    if (/termohon/i.test(cleanedText)) {
      statusPihak = "Termohon";
    } else if (/tergugat/i.test(cleanedText)) {
      statusPihak = "Tergugat";
    } else if (/pemohon/i.test(cleanedText)) {
      statusPihak = "Pemohon";
    } else if (/penggugat/i.test(cleanedText)) {
      statusPihak = "Penggugat";
    }
  }

  // Check if status Pihak is Tergugat and has the specific sentence
  let statusAlamat = "Diketahui"; // Default
  if (statusPihak === "Tergugat") {
    const normalizedText = cleanedText.replace(/\s+/g, " ");
    if (/sekarang\s+tidak\s+diketahui\s+alamatnya\s+dengan\s+jelas\s+yang\s+pasti\s+di\s+dalam\s+maupun\s+di\s*luar\s+wilayah\s+negara\s+kesatuan\s+Republik\s+Indonesia/i.test(normalizedText)) {
      statusAlamat = "Tidak Diketahui Alamatnya";
    }
  }

  // 10. Jenis Pihak
  let jenisPihak = "Perorangan";
  if (/PT\b|CV\b|Yayasan|Koperasi|Instansi|Dinas/i.test(nama)) {
    jenisPihak = "Badan Hukum";
  }

  // 11. Status Pernikahan
  let statusKawin = "Kawin"; // Default is always "Kawin"
  if (/belum kawin|belum menikah/i.test(cleanedText)) {
    statusKawin = "Belum Kawin";
  } else if (/janda|duda|cerai hidup/i.test(cleanedText)) {
    statusKawin = "Cerai Hidup";
  } else if (/cerai mati/i.test(cleanedText)) {
    statusKawin = "Cerai Mati";
  }

  // 12. Warga Negara
  let wargaNegara = "Indonesia";

  // 13. Bank Account details (Default namaRekening to the party's parsed Name)
  let namaBank = "";
  let nomorRekening = "";
  let namaRekening = nama;

  return {
    nama,
    tempatLahir,
    tanggalLahir,
    tanggalLahirFormatted,
    tanggalLahirIndo,
    nik,
    agama,
    pendidikan,
    pekerjaan,
    jenisKelamin,
    telepon,
    email,
    statusKawin,
    wargaNegara,
    alamatLengkap: removePunctuation(alamatLengkap),
    provinsi: removePunctuation(provinsi),
    kabupaten: removePunctuation(kabupaten),
    kecamatan: removePunctuation(kecamatan),
    kelurahan: removePunctuation(kelurahan),
    dusun: removePunctuation(dusun),
    rt,
    rw,
    statusPihak,
    jenisPihak,
    namaBank,
    nomorRekening,
    namaRekening,
    jenisIdentitas: "KTP",
    statusAlamat
  };
}
