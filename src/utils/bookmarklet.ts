/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PartyData } from "../types";

/**
 * Shared form-filling and UI rendering logic used by both bookmarklets.
 * This script is interpolated dynamically to prevent code duplication.
 */
const SHARED_BOOKMARKLET_FUNCTIONS = `
    function cleanNameForCompare(str) {
      if (!str) return '';
      return str.toLowerCase()
        .replace(/\\b(kabupaten|kab\\.|kab|kota|kot\\.|kecamatan|kec\\.|kec|desa|kelurahan|kel\\.|kel)\\b/gi, '')
        .replace(/[^a-z0-9]/gi, '')
        .trim();
    }

    function removePunctuation(str) {
      if (!str) return '';
      var clean = str.replace(/[^a-zA-Z0-9\\s]/gi, ' ');
      return clean.replace(/\\s+/g, ' ').trim();
    }

    const indonesianMonths = {
      januari: "01", jan: "01", februari: "02", pebruari: "02", feb: "02",
      maret: "03", mar: "03", april: "04", apr: "04", mei: "05", may: "05",
      juni: "06", jun: "06", juli: "07", jul: "07", agustus: "08", agt: "08", agu: "08",
      september: "09", sep: "09", oktober: "10", okt: "10", november: "11", nopember: "11", nov: "11",
      desember: "12", des: "12"
    };

    const fullMonthNames = {
      "01": "Januari", "02": "Februari", "03": "Maret", "04": "April", "05": "Mei", "06": "Juni",
      "07": "Juli", "08": "Agustus", "09": "September", "10": "Oktober", "11": "November", "12": "Desember"
    };

    function parsePartyText(text) {
      const cleanedText = text.trim();
      let nama = "";
      const nameEndMatch = cleanedText.match(/^(.*?)(?:,\\s*(?:tempat tanggal lahir|tempat\\/tanggal lahir|lahir di|NIK|agama|beragama|umur|umur\\s*\\d|binti|bin\\s+[A-Z]|$))/i);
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

      let jenisKelamin = "Laki-laki";
      if (/\\bbinti\\b/i.test(nama) || /\\bperempuan\\b/i.test(cleanedText)) {
        jenisKelamin = "Perempuan";
      }

      let nik = "";
      const nikMatch = cleanedText.match(/NIK\\s*:?\\s*(\\d{16})/i);
      if (nikMatch) {
        nik = nikMatch[1];
      } else {
        const genericNikMatch = cleanedText.match(/\\b\\d{16}\\b/);
        if (genericNikMatch) {
          nik = genericNikMatch[0];
        }
      }

      let tempatLahir = "";
      let tanggalLahirFormatted = "";
      let tanggalLahir = "";
      let tanggalLahirIndo = "";

      const birthMatch = cleanedText.match(/(?:tempat tanggal lahir|tempat\\/tanggal lahir|lahir di|tempat dan tanggal lahir)\\s*:?\\s*([a-zA-Z\\s]+?),\\s*(\\d{1,2})\\s+([a-zA-Z]+)\\s+(\\d{4})/i);
      if (birthMatch) {
        tempatLahir = birthMatch[1].trim();
        const day = birthMatch[2].padStart(2, "0");
        const monthStr = birthMatch[3].toLowerCase();
        const year = birthMatch[4];
        const monthNum = indonesianMonths[monthStr] || "01";
        tanggalLahirFormatted = day + "-" + monthNum + "-" + year;
        tanggalLahir = year + "-" + monthNum + "-" + day;
        tanggalLahirIndo = day + " " + fullMonthNames[monthNum] + " " + year;
      } else {
        const placeMatch = cleanedText.match(/(?:tempat lahir|lahir di)\\s*:?\\s*([a-zA-Z\\s]+?)(?:,|\\s+tanggal|$)/i);
        if (placeMatch) {
          tempatLahir = placeMatch[1].trim();
        }
      }

      let agama = "";
      const agamaMatch = cleanedText.match(/(?:agama|beragama)\\s*:?\\s*([a-zA-Z]+)/i);
      if (agamaMatch) {
        const matchedAgama = agamaMatch[1].trim();
        agama = matchedAgama.charAt(0).toUpperCase() + matchedAgama.slice(1).toLowerCase();
      }

      let pendidikan = "";
      const pendidikanMatch = cleanedText.match(/(?:pendidikan terakhir|pendidikan)\\s*:?\\s*([a-zA-Z0-9\\s\\.\\-]+?)(?=\\s*(?:,|;|\\bpekerjaan\\b|\\bbekerja\\b|\\btempat\\b|\\balamat\\b|\\bagama\\b|\\bnik\\b|\\btelepon\\b|\\bemail\\b|\\bsebagai\\b|\\(|$))/i);
      if (pendidikanMatch) {
        pendidikan = pendidikanMatch[1].trim();
      }

      let pekerjaan = "";
      const pekerjaanMatch = cleanedText.match(/(?:pekerjaan|bekerja sebagai|bekerja)\\s*:?\\s*([a-zA-Z0-9\\s\\.\\-\\/]+?)(?=\\s*(?:,|;|\\btempat tinggal\\b|\\btempat kediaman\\b|\\bbertempat tinggal\\b|\\bkediaman\\b|\\balamat\\b|\\bagama\\b|\\bnik\\b|\\btelepon\\b|\\bemail\\b|\\bsebagai\\b|\\(|$))/i);
      if (pekerjaanMatch) {
        pekerjaan = pekerjaanMatch[1].trim();
      }

      let telepon = "";
      let email = "";
      const contactGroupMatch = cleanedText.match(/\\(([^)]+)\\)/);
      if (contactGroupMatch) {
        const inner = contactGroupMatch[1];
        const parts = inner.split("/");
        for (let part of parts) {
          const trimmed = part.trim();
          if (trimmed.includes("@")) {
            email = trimmed;
          } else if (/\\d+/.test(trimmed)) {
            telepon = trimmed.replace(/[^0-9]/g, "");
          }
        }
      }

      if (!telepon) {
        const telMatch = cleanedText.match(/(?:No\\.?\\s*HP|telepon|hp|telp)\\s*:?\\s*([0-9\\-\\s\\+]+)/i);
        if (telMatch) {
          telepon = telMatch[1].trim().replace(/[^0-9]/g, "");
        } else {
          const genericTelMatch = cleanedText.match(/\\b08\\d{8,11}\\b/);
          if (genericTelMatch) {
            telepon = genericTelMatch[0];
          }
        }
      }

      if (!email) {
        const emailMatch = cleanedText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
        if (emailMatch) {
          email = emailMatch[0];
        }
      }

      let alamatLengkap = "";
      let provinsi = "";
      let kabupaten = "";
      let kecamatan = "";
      let kelurahan = "";
      let dusun = "";
      let rt = "";
      let rw = "";

      const addressMatch = cleanedText.match(/(?:tempat tinggal di|tempat kediaman di|bertempat tinggal di|berkediaman di|alamat)\\s*(?:tempat tinggal|tempat kediaman|bertempatan tinggal|berkediaman|di)?\\s*:?\\s*([\\s\\S]+?)(?=\\s*(?:\\(|(?:No\\.?\\s*HP|telepon|hp|telp|email|sebagai|disebut)\\b|;|$))/i);
      if (addressMatch) {
        alamatLengkap = addressMatch[1].trim();
        
        const rtMatch = alamatLengkap.match(/RT\\s*(\\d+)/i);
        if (rtMatch) rt = rtMatch[1].padStart(2, "0");

        const rwMatch = alamatLengkap.match(/RW\\s*(\\d+)/i);
        if (rwMatch) rw = rwMatch[1].padStart(2, "0");

        /* Desa / Kelurahan */
        const desaMatch = alamatLengkap.match(/(?:Desa|Kelurahan|Kel\\.|Desa\\/Kelurahan)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
        if (desaMatch) {
          kelurahan = desaMatch[1].trim();
        }

        /* Kecamatan */
        const kecMatch = alamatLengkap.match(/(?:Kecamatan|Kec\\.)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
        if (kecMatch) {
          kecamatan = kecMatch[1].trim();
        }

        /* Kabupaten / Kota */
        const kabMatch = alamatLengkap.match(/(?:Kabupaten|Kab\\.|Kota|Kodya)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
        if (kabMatch) {
          const typeStr = kabMatch[0].toLowerCase();
          const name = kabMatch[1].trim();
          const formattedName = name.split(/\\s+/).map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
          if (typeStr.indexOf('kab') !== -1) {
            kabupaten = "Kabupaten " + formattedName;
          } else {
            kabupaten = "Kota " + formattedName;
          }
        } else {
          if (/Blitar/i.test(alamatLengkap)) kabupaten = "Kabupaten Blitar";
          else if (/Malang/i.test(alamatLengkap)) kabupaten = "Kabupaten Malang";
          else if (/Surabaya/i.test(alamatLengkap)) kabupaten = "Kota Surabaya";
        }

        const dusunMatch = alamatLengkap.match(/(?:Dusun|Jalan|Jl\\.)\\s*([a-zA-Z0-9\\s]+?)(?=\\s*(?:RT|RW|Desa|Kelurahan|Kecamatan|$))/i);
        if (dusunMatch) {
          dusun = dusunMatch[1].trim();
        } else {
          const preRtMatch = alamatLengkap.match(/^([^,]+?)(?=\\s*(?:RT|RW|Desa|Kelurahan|Kecamatan))/i);
          if (preRtMatch) {
            dusun = preRtMatch[1].trim();
          }
        }
      }

      /* Fallback global search for Kabupaten/Kecamatan/Kelurahan if missing in parsed address */
      if (!kabupaten) {
        const kabGlobalMatch = cleanedText.match(/(?:Kabupaten|Kab\\.|Kota|Kodya)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
        if (kabGlobalMatch) {
          const typeStr = kabGlobalMatch[0].toLowerCase();
          const name = kabGlobalMatch[1].trim();
          const formattedName = name.split(/\\s+/).map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
          if (typeStr.indexOf('kab') !== -1) {
            kabupaten = "Kabupaten " + formattedName;
          } else {
            kabupaten = "Kota " + formattedName;
          }
        }
      }
      if (!kecamatan) {
        const kecGlobalMatch = cleanedText.match(/(?:Kecamatan|Kec\\.)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
        if (kecGlobalMatch) {
          kecamatan = kecGlobalMatch[1].trim();
        }
      }
      if (!kelurahan) {
        const desaGlobalMatch = cleanedText.match(/(?:Desa|Kelurahan|Kel\\.|Desa\\/Kelurahan)\\s*:?\\s*([^,.\\n\\s();]+(?:\\s+[^,.\\n\\s();]+)*)/i);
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
        for (let i = 0; i < provinces.length; i++) {
          const p = provinces[i];
          if (new RegExp(p, "i").test(textToSearch)) {
            provinsi = p;
            break;
          }
        }
        if (!provinsi) {
          provinsi = "Jawa Timur";
        }
      }

      /* Robust Status Pihak Parsing */
      let statusPihak = "Penggugat";
      const statusRegex = /(?:status peran pihak|status pihak|peran pihak|sebagai|disebut\\s+sebagai|disebut)\\s*:?\\s*([a-zA-Z\\-]+)/i;
      const statusMatch = cleanedText.match(statusRegex);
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

      /* Check if status Pihak is Tergugat and has the specific sentence */
      let statusAlamat = "Diketahui";
      if (statusPihak === "Tergugat") {
        const normalizedText = cleanedText.replace(/\\s+/g, " ");
        if (/sekarang\\s+tidak\\s+diketahui\\s+alamatnya\\s+dengan\\s+jelas\\s+yang\\s+pasti\\s+di\\s+dalam\\s+maupun\\s+di\\s*luar\\s+wilayah\\s+negara\\s+kesatuan\\s+Republik\\s+Indonesia/i.test(normalizedText)) {
          statusAlamat = "Tidak Diketahui Alamatnya";
        }
      }

      let jenisPihak = "Perorangan";
      if (/PT\\b|CV\\b|Yayasan|Koperasi|Instansi|Dinas/i.test(nama)) {
        jenisPihak = "Badan Hukum";
      }

      let statusKawin = "Kawin"; /* Default is always "Kawin" */
      if (/belum kawin|belum menikah/i.test(cleanedText)) {
        statusKawin = "Belum Kawin";
      } else if (/janda|duda|cerai hidup/i.test(cleanedText)) {
        statusKawin = "Cerai Hidup";
      } else if (/cerai mati/i.test(cleanedText)) {
        statusKawin = "Cerai Mati";
      }

      let wargaNegara = "Indonesia";

      let namaBank = "";
      let nomorRekening = "";
      let namaRekening = nama;
      
      let jenisIdentitas = "KTP";

      return {
        nama, tempatLahir, tanggalLahir, tanggalLahirFormatted, tanggalLahirIndo,
        nik, agama, pendidikan, pekerjaan, jenisKelamin, telepon, email,
        statusKawin, wargaNegara, 
        alamatLengkap: removePunctuation(alamatLengkap), 
        provinsi: removePunctuation(provinsi), 
        kabupaten: removePunctuation(kabupaten), 
        kecamatan: removePunctuation(kecamatan), 
        kelurahan: removePunctuation(kelurahan), 
        dusun: removePunctuation(dusun), 
        rt, rw, statusPihak, jenisPihak, namaBank, nomorRekening, namaRekening, jenisIdentitas,
        statusAlamat
      };
    }

    function rebuildPanelWithFilledData(currentPanel, data, appUrl, sessionId) {
      currentPanel.innerHTML = '';
      
      const newHeader = document.createElement('div');
      newHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:12px;margin-bottom:12px;';
      newHeader.innerHTML = '<h3 style="margin:0;font-size:14px;font-weight:700;color:#10B981;display:flex;align-items:center;gap:6px;">⚡ e-Court Auto-Fill Assistant</h3>';
      
      const newCloseBtn = document.createElement('button');
      newCloseBtn.textContent = '✕';
      newCloseBtn.style.cssText = 'background:none;border:none;color:#9CA3AF;font-size:16px;cursor:pointer;padding:4px;line-height:1;';
      newCloseBtn.onclick = function() { currentPanel.remove(); };
      newHeader.appendChild(newCloseBtn);
      currentPanel.appendChild(newHeader);
      
      const newBody = document.createElement('div');
      newBody.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
      
      const newIntro = document.createElement('p');
      newIntro.style.cssText = 'margin:0;color:#D1D5DB;font-size:12px;line-height:1.4;';
      newIntro.innerHTML = 'Data pihak <b>' + data.nama + '</b> aktif. Mengisi otomatis form e-Court...';
      newBody.appendChild(newIntro);

      const statusList = document.createElement('div');
      statusList.style.cssText = 'background:rgba(255,255,255,0.04);border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:6px;';
      
      const fieldsToFill = [
        { label: 'Status Pihak', value: data.statusPihak, isSelect: true, searchTerms: ['pihak_id', 'pihak_id[]', 'status_pihak', 'status_pihak_id', 'id_status_pihak', 'pihak_status', 'status', 'id_pihak', 'status_id', 'sebagai', 'status_peran_pihak', 'status_peran', 'peran_pihak', 'peran', 'peran_pihak_id', 'id_status_peran', 'id_peran', 'peran_id'], excludes: ['kawin', 'nikah', 'perkawinan', 'pernikahan', 'menikah', 'hubungan'] },
        { label: 'Jenis Pihak', value: data.jenisPihak, isSelect: true, searchTerms: ['jenis_pihak', 'tipe_pihak', 'pihak_jenis', 'jenis'], excludes: [] },
        { label: 'Jenis Identitas', value: data.jenisIdentitas || 'KTP', isSelect: true, searchTerms: ['jenis_identitas', 'tipe_identitas', 'identitas_jenis', 'id_jenis_identitas', 'identitas'], excludes: ['nomor', 'no_ktp', 'no_identitas', 'nik'] },
        { label: 'Nama', value: data.nama, searchTerms: ['nama_pihak', 'nm_pihak', 'nama', 'pihak_nama', 'pihak[nama]', 'nama_lengkap', 'nama_lengkap_pihak', 'namaPihak', 'nama_id', 'nama_pendaftar'], excludes: ['ibu', 'ayah', 'kuasa', 'saksi', 'suami', 'istri', 'panggilan', 'kecil', 'lawan', 'bapak', 'keluarga', 'kerabat', 'anak', 'orang_tua', 'orangtua', 'kuasa_hukum', 'bank', 'rekening'] },
        { label: 'No. Identitas / NIK', value: data.nik, searchTerms: ['nomor_identitas', 'nik', 'no_ktp', 'identitas', 'no_identitas', 'nomor_id'], excludes: [] },
        { label: 'Tempat Lahir', value: data.tempatLahir, searchTerms: ['tmp_lahir', 'tempat_lahir', 'pihak_tmp_lahir', 'tmpt_lahir', 'tmp_lahir_pihak', 'tmp_lahir_pemohon', 'lahir_tempat', 'tempat_kelahiran', 'tempat_lahir_pihak'], excludes: ['tinggal', 'kediaman', 'alamat', 'surat', 'domisili', 'kantor', 'kerja', 'ibu', 'ayah', 'kuasa'] },
        { label: 'Tanggal Lahir', value: data.tanggalLahirFormatted || data.tanggalLahir, searchTerms: ['tgl_lahir', 'tanggal_lahir', 'pihak_tgl_lahir', 'tgl_lahir_pihak', 'tgl_lahir_pemohon', 'lahir_tanggal', 'tanggal_kelahiran', 'tgl_lahir_pihak'], excludes: ['perkawinan', 'nikah', 'cerai', 'gugat', 'daftar', 'ibu', 'ayah', 'kuasa', 'saksi', 'surat', 'identitas', 'ktp', 'berlaku'] },
        { label: 'Telepon', value: data.telepon, searchTerms: ['telepon', 'no_telp', 'telp', 'pihak_telepon', 'no_telepon', 'telepon_pihak'], excludes: ['handphone', 'hp', 'no_hp', 'no_handphone', 'nomor_hp'] },
        { label: 'Handphone', value: data.telepon, searchTerms: ['handphone', 'hp', 'no_hp', 'no_handphone', 'nomor_hp', 'mobile', 'telp_hp', 'telepon_hp', 'handphone_pihak'], excludes: [] },
        { label: 'Email', value: data.email, searchTerms: ['email', 'surel', 'e_mail', 'pihak_email', 'email_pihak'], excludes: [] },
        { label: 'Alamat', value: data.alamatLengkap, searchTerms: ['alamat', 'alamat_lengkap', 'alamat_tinggal', 'alamat_pihak', 'domisili', 'tempat_tinggal', 'tempat_kediaman', 'alamat_pemohon', 'alamat_pendaftar'], excludes: [] },
        { label: 'Status Alamat', value: data.statusAlamat || 'Diketahui', isSelect: true, searchTerms: ['status_alamat', 'alamat_status', 'is_ghaib', 'status_kediaman', 'alamat_diketahui'], excludes: [] },
        { label: 'Provinsi', value: data.provinsi, isSelect: true, searchTerms: ['provinsi', 'provinsi_id', 'id_provinsi', 'propinsi', 'propinsi_id', 'id_prop', 'prop'], excludes: [] },
        { label: 'Kabupaten', value: data.kabupaten, isSelect: true, searchTerms: ['kabupaten', 'kabupaten_id', 'id_kabupaten', 'kota', 'kota_id', 'id_kota', 'kab_kota'], excludes: [] },
        { label: 'Kecamatan', value: data.kecamatan, isSelect: true, searchTerms: ['kecamatan', 'kecamatan_id', 'id_kecamatan', 'kec'], excludes: [] },
        { label: 'Kelurahan', value: data.kelurahan, isSelect: true, searchTerms: ['kelurahan', 'kelurahan_id', 'id_kelurahan', 'kel', 'desa', 'desa_id', 'id_desa'], excludes: [] },
        { label: 'Pekerjaan', value: data.pekerjaan, searchTerms: ['pekerjaan', 'profesi', 'pkrjn', 'pihak_pekerjaan', 'pekerjaan_pihak'], excludes: [] },
        { label: 'Agama', value: data.agama, isSelect: true, searchTerms: ['agama', 'agama_id', 'id_agama', 'pihak_agama'], excludes: [] },
        { label: 'Jenis Kelamin', value: data.jenisKelamin, isSelect: true, searchTerms: ['jenis_kelamin', 'jk', 'kelamin', 'id_jenkel', 'jns_kelamin', 'sex', 'gender', 'pihak_jk'], excludes: [] },
        { label: 'Pendidikan', value: data.pendidikan, isSelect: true, searchTerms: ['pendidikan', 'id_pendidikan', 'pendidikan_id', 'pihak_pendidikan'], excludes: [] },
        { label: 'Warga Negara', value: data.wargaNegara, searchTerms: ['warganegara', 'kewarganegaraan', 'warga_negara', 'wn', 'pihak_warganegara'], excludes: [] },
        { label: 'Status Kawin', value: data.statusKawin || "Kawin", isSelect: true, searchTerms: ['status_kawin', 'status_kawin_id', 'perkawinan', 'status_nikah', 'pihak_status_kawin', 'status_perkawinan', 'pernikahan', 'kawin'], excludes: [] },
        { label: 'Nama Bank', value: data.namaBank, searchTerms: ['bank', 'nama_bank', 'bank_nama', 'bank_id', 'id_bank'], excludes: [] },
        { label: 'Nomor Rekening', value: data.nomorRekening, searchTerms: ['nomor_rekening', 'no_rekening', 'rekening_no', 'norek', 'rekening'], excludes: ['nama_rekening', 'atas_nama', 'pemilik_rekening'] },
        { label: 'Nama Rekening', value: data.namaRekening, searchTerms: ['nama_rekening', 'pemilik_rekening', 'rekening_nama', 'atas_nama', 'nama_pemilik_rekening'], excludes: [] }
      ];

      function findFormElement(searchTerms, isSelect, excludes) {
        excludes = excludes || [];
        
        /* 1. If isSelect is true, search and prioritize select elements first */
        if (isSelect) {
          const selects = Array.from(document.querySelectorAll('select'));
          
          /* Exact name or id match */
          for (let i = 0; i < selects.length; i++) {
            const el = selects[i];
            const name = (el.getAttribute('name') || '').toLowerCase();
            const id = (el.getAttribute('id') || '').toLowerCase();
            
            let isExcluded = false;
            for (let e = 0; e < excludes.length; e++) {
              if (name.includes(excludes[e]) || id.includes(excludes[e])) {
                isExcluded = true;
                break;
              }
            }
            if (isExcluded) continue;

            for (let s = 0; s < searchTerms.length; s++) {
              const term = searchTerms[s].toLowerCase();
              if (name === term || id === term) {
                return el;
              }
            }
          }

          /* Fuzzy containing name or id match */
          for (let i = 0; i < selects.length; i++) {
            const el = selects[i];
            const name = (el.getAttribute('name') || '').toLowerCase();
            const id = (el.getAttribute('id') || '').toLowerCase();

            let isExcluded = false;
            for (let e = 0; e < excludes.length; e++) {
              if (name.includes(excludes[e]) || id.includes(excludes[e])) {
                isExcluded = true;
                break;
              }
            }
            if (isExcluded) continue;

            for (let s = 0; s < searchTerms.length; s++) {
              const term = searchTerms[s].toLowerCase();
              if ((name && name.includes(term)) || (id && id.includes(term))) {
                return el;
              }
            }
          }
        }

        /* 2. Normal search for any non-hidden inputs */
        const allInputs = Array.from(document.querySelectorAll('input, select, textarea')).filter(function(el) {
          if (el.tagName === 'INPUT' && el.type === 'hidden') {
            return false;
          }
          return true;
        });
        
        function findBestSubInput(inputs, sTerms, excls) {
          const filtered = inputs.filter(function(el) {
            return !(el.tagName === 'INPUT' && el.type === 'hidden');
          });
          if (filtered.length === 0) return inputs[0];
          
          for (let i = 0; i < filtered.length; i++) {
            const el = filtered[i];
            const name = (el.getAttribute('name') || '').toLowerCase();
            const id = (el.getAttribute('id') || '').toLowerCase();
            
            for (let s = 0; s < sTerms.length; s++) {
              const term = sTerms[s].toLowerCase();
              if ((name && name.includes(term)) || (id && id.includes(term))) {
                return el;
              }
            }
          }
          return filtered[0];
        }

        for (let i = 0; i < allInputs.length; i++) {
          const el = allInputs[i];
          const name = (el.getAttribute('name') || '').toLowerCase();
          const id = (el.getAttribute('id') || '').toLowerCase();
          
          let isExcluded = false;
          for (let e = 0; e < excludes.length; e++) {
            if (name.includes(excludes[e]) || id.includes(excludes[e])) {
              isExcluded = true;
              break;
            }
          }
          if (isExcluded) continue;

          for (let s = 0; s < searchTerms.length; s++) {
            const term = searchTerms[s].toLowerCase();
            if (name === term || id === term) {
              return el;
            }
          }
        }

        for (let i = 0; i < allInputs.length; i++) {
          const el = allInputs[i];
          const name = (el.getAttribute('name') || '').toLowerCase();
          const id = (el.getAttribute('id') || '').toLowerCase();
          const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();

          let isExcluded = false;
          for (let e = 0; e < excludes.length; e++) {
            if (name.includes(excludes[e]) || id.includes(excludes[e])) {
              isExcluded = true;
              break;
            }
          }
          if (isExcluded) continue;

          for (let s = 0; s < searchTerms.length; s++) {
            const term = searchTerms[s].toLowerCase();
            if ((name && name.includes(term)) || (id && id.includes(term)) || (placeholder && placeholder.includes(term))) {
              return el;
            }
          }
        }

        const labels = Array.from(document.querySelectorAll('label, span, th, td'));
        for (let j = 0; j < labels.length; j++) {
          const labelEl = labels[j];
          const labelText = (labelEl.textContent || '').trim().toLowerCase();
          
          let isExcluded = false;
          for (let e = 0; e < excludes.length; e++) {
            if (labelText.includes(excludes[e])) {
              isExcluded = true;
              break;
            }
          }
          if (isExcluded) continue;

          let matchFound = false;
          for (let s = 0; s < searchTerms.length; s++) {
            const term = searchTerms[s].replace(/_/g, ' ').toLowerCase();
            if (labelText === term || labelText.includes(term)) {
              matchFound = true;
              break;
            }
          }

          if (matchFound) {
            let element = null;
            if (labelEl.getAttribute('for')) {
              element = document.getElementById(labelEl.getAttribute('for'));
            }
            if (!element) {
              const subInputs = Array.from(labelEl.querySelectorAll('input, select, textarea'));
              if (subInputs.length > 0) {
                element = findBestSubInput(subInputs, searchTerms, excludes);
              }
            }
            if (!element && labelEl.nextElementSibling) {
              const subInputs = Array.from(labelEl.nextElementSibling.querySelectorAll('input, select, textarea'));
              if (subInputs.length > 0) {
                element = findBestSubInput(subInputs, searchTerms, excludes);
              } else if (['input', 'select', 'textarea'].includes(labelEl.nextElementSibling.tagName.toLowerCase())) {
                element = labelEl.nextElementSibling;
              }
            }
            if (element) return element;
          }
        }

        return null;
      }

      function runAutoFill() {
        let hasUnfinishedDropdowns = false;
        
        fieldsToFill.forEach(function(f) {
          /* Enforce default value of 'Kawin' (Married) as requested by the user */
          if (f.label === 'Status Kawin') {
            f.value = 'Kawin';
          }
          if (!f.value) return;
          
          const element = findFormElement(f.searchTerms, f.isSelect, f.excludes);
          const idLabel = 'row-' + f.label.split(' ').join('-').split('/').join('-');
          const itemRow = document.getElementById(idLabel);
          
          if (element) {
            if (f.isSelect) {
              const options = Array.from(element.options || []);
              const matched = options.find(function(o) {
                const optText = o.text.toLowerCase();
                const optVal = o.value.toLowerCase();
                const valLower = f.value.toLowerCase();

                /* Skip placeholder/empty options to prevent incorrect partial matches (e.g., "-- Pilih Status Perkawinan --") */
                const isPlaceholder = !optVal || optVal === '0' || optVal === '-1' || /pilih|choose|select|--/i.test(optText) || /pilih|choose|select|--/i.test(optVal);
                if (isPlaceholder) return false;

                /* 1. Specialized field mappings should run FIRST to prevent loose direct checks from mismatched matches */
                
                /* Gender check */
                if (f.label === 'Jenis Kelamin' || f.label === 'Gender') {
                  if (valLower.startsWith('laki') && (optText === 'l' || optVal === 'l' || optText.includes('laki'))) return true;
                  if (valLower.startsWith('perempuan') && (optText === 'p' || optVal === 'p' || optText.includes('perempuan') || optText.includes('wanita'))) return true;
                }

                /* Education mapping */
                if (f.label === 'Pendidikan') {
                  const isSma = /sma|slta|smu|aliyah|kejuruan|smk|atas/i.test(valLower);
                  const isSmp = /smp|sltp|tsanawiyah|pertama/i.test(valLower);
                  const isSd = /sd|mi|dasar|ibtidaiyah/i.test(valLower);
                  const isS1 = /s1|sarjana|strata 1|strata\s*i\b/i.test(valLower);
                  const isS2 = /s2|magister|strata 2|strata\s*ii\b/i.test(valLower);
                  const isS3 = /s3|doktor|strata 3|strata\s*iii\b/i.test(valLower);
                  const isD1 = /d1|d-1|diploma 1|diploma\s*i\b/i.test(valLower);
                  const isD2 = /d2|d-2|diploma 2|diploma\s*ii\b/i.test(valLower);
                  const isD3 = /d3|d-3|diploma 3|diploma\s*iii\b|amd/i.test(valLower);
                  const isD4 = /d4|d-4|diploma 4|diploma\s*iv\b/i.test(valLower);

                  if (isSma && (/sma/i.test(optText) || /slta/i.test(optText) || /smu/i.test(optText) || /atas/i.test(optText))) return true;
                  if (isSmp && (/smp/i.test(optText) || /sltp/i.test(optText) || /pertama/i.test(optText))) return true;
                  if (isSd && (/sd/i.test(optText) || /dasar/i.test(optText))) return true;
                  if (isS1 && (/s1/i.test(optText) || /sarjana/i.test(optText) || /strata 1/i.test(optText) || /strata\s*i\b/i.test(optText) || /s\-1/i.test(optText))) return true;
                  if (isS2 && (/magister/i.test(optText) || /s2/i.test(optText) || /strata 2/i.test(optText) || /strata\s*ii\b/i.test(optText) || /s\-2/i.test(optText))) return true;
                  if (isS3 && (/doktor/i.test(optText) || /s3/i.test(optText) || /strata 3/i.test(optText) || /strata\s*iii\b/i.test(optText) || /s\-3/i.test(optText))) return true;
                  if (isD1 && (/d1/i.test(optText) || /diploma 1/i.test(optText) || /diploma\s*i\b/i.test(optText) || /d\-1/i.test(optText))) return true;
                  if (isD2 && (/d2/i.test(optText) || /diploma 2/i.test(optText) || /diploma\s*ii\b/i.test(optText) || /d\-2/i.test(optText))) return true;
                  if (isD3 && (/d3/i.test(optText) || /diploma 3/i.test(optText) || /diploma\s*iii\b/i.test(optText) || /d\-3/i.test(optText) || /amd/i.test(optText))) return true;
                  if (isD4 && (/d4/i.test(optText) || /diploma 4/i.test(optText) || /diploma\s*iv\b/i.test(optText) || /d\-4/i.test(optText))) return true;
                }

                /* Religion mapping */
                if (f.label === 'Agama') {
                  const isIslam = /islam/i.test(valLower);
                  const isKristen = /kristen|protestan/i.test(valLower);
                  const isKatolik = /katolik/i.test(valLower);
                  const isHindu = /hindu/i.test(valLower);
                  const isBudha = /budha|buddha/i.test(valLower);
                  const isKonghucu = /konghucu|khonghucu/i.test(valLower);

                  if (isIslam && /islam/i.test(optText)) return true;
                  if (isKristen && (/kristen/i.test(optText) || /protestan/i.test(optText))) return true;
                  if (isKatolik && /katolik/i.test(optText)) return true;
                  if (isHindu && /hindu/i.test(optText)) return true;
                  if (isBudha && /budha/i.test(optText)) return true;
                  if (isKonghucu && /konghucu/i.test(optText)) return true;
                }

                /* Marital Status mapping */
                if (f.label === 'Status Kawin') {
                  const isBelum = /belum/i.test(valLower) || /lajang|single/i.test(valLower);
                  const isCeraiHidup = /cerai hidup/i.test(valLower) || (/duda/i.test(valLower) && !/mati/i.test(valLower)) || (/janda/i.test(valLower) && !/mati/i.test(valLower));
                  const isCeraiMati = /cerai mati/i.test(valLower);
                  const isKawin = !isBelum && !isCeraiHidup && !isCeraiMati;

                  const optTextLower = optText.toLowerCase();
                  const optValLower = optVal.toLowerCase();

                  if (isKawin) {
                    // Option must NOT contain "belum", "cerai", "janda", or "duda"
                    if (/belum|lajang|single|cerai|duda|janda/i.test(optTextLower) || /belum|lajang|single|cerai|duda|janda/i.test(optValLower)) {
                      return false;
                    }
                    if (/kawin|menikah|nikah/i.test(optTextLower) || /kawin|menikah|nikah/i.test(optValLower)) {
                      return true;
                    }
                    // e-court option 1 is "Kawin"
                    if (optVal === '1' || optVal === 'kawin') return true;
                  }

                  if (isBelum) {
                    // Option must contain "belum", "lajang", or "single"
                    if (/belum|lajang|single/i.test(optTextLower) || /belum|lajang|single/i.test(optValLower)) {
                      return true;
                    }
                    // e-court option 2 is "Belum Kawin"
                    if (optVal === '2' || optVal === 'belum_kawin') return true;
                  }

                  if (isCeraiHidup) {
                    // Match Duda or Janda specifically if possible
                    if (/duda/i.test(valLower) && /duda/i.test(optTextLower)) return true;
                    if (/janda/i.test(valLower) && /janda/i.test(optTextLower)) return true;
                    if (/cerai hidup|cerai_hidup/i.test(optTextLower) || /cerai hidup|cerai_hidup/i.test(optValLower)) return true;
                    // e-court fallback for Duda (3) or Janda (4) or Cerai Hidup (3)
                    if (/duda/i.test(valLower) && (optVal === '3' || optVal === 'duda')) return true;
                    if (/janda/i.test(valLower) && (optVal === '4' || optVal === 'janda')) return true;
                    if (optVal === '3' || optVal === 'cerai_hidup') return true;
                  }

                  if (isCeraiMati) {
                    if (/cerai mati|cerai_mati/i.test(optTextLower) || /cerai mati|cerai_mati/i.test(optValLower)) return true;
                    if (optVal === '4' || optVal === 'cerai_mati') return true;
                  }

                  return false;
                }

                /* Status Pihak / Pihak ID mapping */
                if (f.label === 'Status Pihak') {
                  const isPenggugat = /penggugat/i.test(valLower);
                  const isTergugat = /tergugat/i.test(valLower);
                  const isPemohon = /pemohon/i.test(valLower);
                  const isTermohon = /termohon/i.test(valLower);

                  /* 1. Exact text match first */
                  if (isPenggugat && /penggugat/i.test(optText)) return true;
                  if (isTergugat && /tergugat/i.test(optText)) return true;
                  if (isPemohon && /pemohon/i.test(optText)) return true;
                  if (isTermohon && /termohon/i.test(optText)) return true;

                  /* 2. Check options in select element to avoid matching the wrong option value too early */
                  const hasPenggugatOption = options.some(function(o) { return /penggugat/i.test(o.text); });
                  const hasPemohonOption = options.some(function(o) { return /pemohon/i.test(o.text); });
                  const hasTergugatOption = options.some(function(o) { return /tergugat/i.test(o.text); });
                  const hasTermohonOption = options.some(function(o) { return /termohon/i.test(o.text); });

                  if (isPenggugat) {
                    if (hasPenggugatOption) {
                      return /penggugat/i.test(optText);
                    } else if (hasPemohonOption) {
                      return /pemohon/i.test(optText);
                    } else {
                      return optVal === '1' || optVal === 'penggugat';
                    }
                  }
                  if (isPemohon) {
                    if (hasPemohonOption) {
                      return /pemohon/i.test(optText);
                    } else if (hasPenggugatOption) {
                      return /penggugat/i.test(optText);
                    } else {
                      return optVal === '1' || optVal === 'pemohon';
                    }
                  }
                  if (isTergugat) {
                    if (hasTergugatOption) {
                      return /tergugat/i.test(optText);
                    } else if (hasTermohonOption) {
                      return /termohon/i.test(optText);
                    } else {
                      return optVal === '2' || optVal === 'tergugat';
                    }
                  }
                  if (isTermohon) {
                    if (hasTermohonOption) {
                      return /termohon/i.test(optText);
                    } else if (hasTergugatOption) {
                      return /tergugat/i.test(optText);
                    } else {
                      return optVal === '2' || optVal === 'termohon';
                    }
                  }
                  return false;
                }

                /* Status Alamat mapping */
                if (f.label === 'Status Alamat') {
                  const isUnknown = /tidak diketahui/i.test(valLower) || /ghaib/i.test(valLower) || /alamatnya/i.test(valLower);
                  const optTextLower = optText.toLowerCase();
                  const optValLower = optVal.toLowerCase();

                  if (isUnknown) {
                    if (/tidak diketahui/i.test(optTextLower) || /ghaib/i.test(optTextLower) || /tidak_diketahui/i.test(optValLower) || /ghaib/i.test(optValLower) || optVal === '2') {
                      return true;
                    }
                  } else {
                    if (/diketahui/i.test(optTextLower) && !/tidak/i.test(optTextLower)) return true;
                    if (optVal === '1' || optVal === 'diketahui') return true;
                  }
                  return false;
                }

                /* 2. Generic direct check fallbacks */
                if (optText.includes(valLower) || optVal === valLower || valLower.includes(optText)) {
                  return true;
                }

                /* 3. Cleaned name compare (extremely robust for Kabupaten/Kecamatan/Kelurahan) */
                const cleanOptText = cleanNameForCompare(optText);
                const cleanVal = cleanNameForCompare(valLower);
                if (cleanOptText && cleanVal && (cleanOptText === cleanVal || cleanOptText.includes(cleanVal) || cleanVal.includes(cleanOptText))) {
                  return true;
                }

                return false;
              });

              if (matched) {
                const isAlreadySet = (element.value === matched.value);
                if (!isAlreadySet) {
                  element.value = matched.value;
                  element.dispatchEvent(new Event('focus', { bubbles: true }));
                  element.dispatchEvent(new Event('change', { bubbles: true }));
                  element.dispatchEvent(new Event('blur', { bubbles: true }));
                  
                  if (window.jQuery) {
                    try {
                      const $el = window.jQuery(element);
                      $el.val(matched.value);
                      $el.trigger('change');
                      $el.trigger('change.select2');
                      $el.trigger('select2:select');
                    } catch(e){}
                  }
                }

                if (itemRow) {
                  const statusSpan = itemRow.querySelector('.status-badge');
                  if (statusSpan) {
                    statusSpan.textContent = '✓ Terisi';
                    statusSpan.style.color = '#10B981';
                  }
                }
              } else {
                if (['Provinsi', 'Kabupaten', 'Kecamatan', 'Kelurahan'].includes(f.label)) {
                  hasUnfinishedDropdowns = true;
                }
                if (itemRow) {
                  const statusSpan = itemRow.querySelector('.status-badge');
                  if (statusSpan) {
                    statusSpan.textContent = '⏳ Memuat...';
                    statusSpan.style.color = '#F59E0B';
                  }
                }
              }
            } else {
              const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value") ? Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set : null;
              const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value") ? Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set : null;
              
              try {
                if (element.tagName === 'TEXTAREA' && nativeTextAreaValueSetter) {
                  nativeTextAreaValueSetter.call(element, f.value);
                } else if (element.tagName === 'INPUT' && nativeInputValueSetter) {
                  nativeInputValueSetter.call(element, f.value);
                } else {
                  element.value = f.value;
                }
              } catch (e) {
                element.value = f.value;
              }

              element.dispatchEvent(new Event('focus', { bubbles: true }));
              element.dispatchEvent(new Event('input', { bubbles: true }));
              element.dispatchEvent(new Event('change', { bubbles: true }));
              element.dispatchEvent(new Event('blur', { bubbles: true }));

              if (f.label === 'Tanggal Lahir' && window.jQuery) {
                const $el = window.jQuery(element);
                if (typeof $el.datepicker === 'function') {
                  try { $el.datepicker('setDate', f.value); } catch(e){}
                  try { $el.trigger('change'); } catch(e){}
                }
              }

              if (itemRow) {
                const statusSpan = itemRow.querySelector('.status-badge');
                if (statusSpan) {
                  statusSpan.textContent = '✓ Terisi';
                  statusSpan.style.color = '#10B981';
                }
              }
            }
          } else {
            if (itemRow) {
              const statusSpan = itemRow.querySelector('.status-badge');
              if (statusSpan) {
                statusSpan.textContent = '✗ Lewat';
                statusSpan.style.color = '#EF4444';
              }
            }
          }
        });

        const addressStatus = document.getElementById('address-cascading-info');
        if (addressStatus) {
          addressStatus.style.display = 'block';
        }

        if (hasUnfinishedDropdowns && (!window.autoFillPassCount || window.autoFillPassCount < 8)) {
          window.autoFillPassCount = (window.autoFillPassCount || 0) + 1;
          setTimeout(runAutoFill, 800);
        }
      }

      fieldsToFill.forEach(function(f) {
        const row = document.createElement('div');
        row.id = 'row-' + f.label.split(' ').join('-').split('/').join('-');
        row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.03);padding:4px 0;font-size:12px;';
        
        const labelSpan = document.createElement('span');
        labelSpan.textContent = f.label;
        labelSpan.style.color = '#E5E7EB';
        
        const valSpan = document.createElement('span');
        const valText = f.value || '-';
        valSpan.textContent = valText.length > 25 ? valText.substring(0, 22) + '...' : valText;
        valSpan.title = valText;
        valSpan.style.cssText = 'color:#9CA3AF;margin-left:auto;margin-right:10px;font-family:monospace;font-size:11px;';
        
        const badge = document.createElement('span');
        badge.className = 'status-badge';
        badge.textContent = 'Belum';
        badge.style.cssText = 'color:#6B7280;font-size:10px;font-weight:600;min-width:50px;text-align:right;';
        
        const copyBtn = document.createElement('button');
        copyBtn.innerHTML = '📋';
        copyBtn.title = 'Salin';
        copyBtn.style.cssText = 'background:none;border:none;cursor:pointer;padding:2px 4px;margin-left:6px;font-size:11px;filter:grayscale(100%);transition:all 0.2s;line-height:1;';
        copyBtn.onmouseover = function() { copyBtn.style.filter = 'none'; };
        copyBtn.onmouseout = function() { copyBtn.style.filter = 'grayscale(100%)'; };
        copyBtn.onclick = function() {
          const dummy = document.createElement('textarea');
          document.body.appendChild(dummy);
          dummy.value = f.value || '';
          dummy.select();
          document.execCommand('copy');
          document.body.removeChild(dummy);
          const original = copyBtn.innerHTML;
          copyBtn.innerHTML = '✓';
          setTimeout(function() { copyBtn.innerHTML = original; }, 1000);
        };

        row.appendChild(labelSpan);
        row.appendChild(valSpan);
        row.appendChild(badge);
        row.appendChild(copyBtn);
        statusList.appendChild(row);
      });
      
      newBody.appendChild(statusList);
      
      const addrHelper = document.createElement('div');
      addrHelper.id = 'address-cascading-info';
      addrHelper.style.cssText = 'background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.25);border-radius:8px;padding:10px;margin-top:5px;display:none;';
      
      const copyScriptProv = "var d = document.createElement('textarea'); d.value = '" + (data.provinsi || "") + "'; document.body.appendChild(d); d.select(); document.execCommand('copy'); document.body.removeChild(d);";
      const copyScriptKab = "var d = document.createElement('textarea'); d.value = '" + (data.kabupaten || "") + "'; document.body.appendChild(d); d.select(); document.execCommand('copy'); document.body.removeChild(d);";
      const copyScriptKec = "var d = document.createElement('textarea'); d.value = '" + (data.kecamatan || "") + "'; document.body.appendChild(d); d.select(); document.execCommand('copy'); document.body.removeChild(d);";
      const copyScriptKel = "var d = document.createElement('textarea'); d.value = '" + (data.kelurahan || "") + "'; document.body.appendChild(d); d.select(); document.execCommand('copy'); document.body.removeChild(d);";

      addrHelper.innerHTML = '<h4 style="margin:0 0 6px 0;font-size:11px;font-weight:700;color:#F59E0B;display:flex;align-items:center;gap:4px;">📍 Panduan Memilih Wilayah (Dropdown e-Court)</h4>' +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:11px;color:#D1D5DB;">' +
        '<div style="display:flex;justify-content:space-between;">Provinsi: <b>' + (data.provinsi || "-") + '</b> <button style="background:none;border:none;cursor:pointer;padding:0;font-size:10px;" onclick="' + copyScriptProv + '">📋</button></div>' +
        '<div style="display:flex;justify-content:space-between;">Kabupaten: <b>' + (data.kabupaten || "-") + '</b> <button style="background:none;border:none;cursor:pointer;padding:0;font-size:10px;" onclick="' + copyScriptKab + '">📋</button></div>' +
        '<div style="display:flex;justify-content:space-between;">Kecamatan: <b>' + (data.kecamatan || "-") + '</b> <button style="background:none;border:none;cursor:pointer;padding:0;font-size:10px;" onclick="' + copyScriptKec + '">📋</button></div>' +
        '<div style="display:flex;justify-content:space-between;">Kelurahan: <b>' + (data.kelurahan || "-") + '</b> <button style="background:none;border:none;cursor:pointer;padding:0;font-size:10px;" onclick="' + copyScriptKel + '">📋</button></div>' +
        '<div style="font-size:10px;color:#9CA3AF;margin-top:4px;line-height:1.2;font-style:italic;">* Pilihlah dari atas ke bawah secara berurutan agar data dropdown dimuat secara dinamis via AJAX.</div>' +
        '</div>';
      newBody.appendChild(addrHelper);
      
      const fillBtn = document.createElement('button');
      fillBtn.textContent = '⚡ ISI FORMULIR OTOMATIS';
      fillBtn.style.cssText = 'background:#10B981;color:#fff;border:none;border-radius:8px;padding:12px;font-weight:700;cursor:pointer;transition:all 0.2s;text-align:center;font-size:13px;letter-spacing:0.5px;box-shadow:0 4px 6px -1px rgba(16,185,129,0.3);margin-top:8px;';
      fillBtn.onmouseover = function() { fillBtn.style.background = '#059669'; };
      fillBtn.onmouseout = function() { fillBtn.style.background = '#10B981'; };
      fillBtn.onclick = function() {
        window.autoFillPassCount = 0;
        runAutoFill();
      };
      newBody.appendChild(fillBtn);

      if (appUrl && sessionId) {
        const syncLatestBtn = document.createElement('button');
        syncLatestBtn.textContent = '🔄 Ambil Data Terkini dari Web App';
        syncLatestBtn.style.cssText = 'background:rgba(255,255,255,0.08);color:#10B981;border:1px solid rgba(16,185,129,0.4);border-radius:8px;padding:9px;font-weight:700;cursor:pointer;transition:all 0.2s;text-align:center;font-size:11px;margin-top:4px;width:100%;box-sizing:border-box;';
        syncLatestBtn.onmouseover = function() { syncLatestBtn.style.background = 'rgba(16,185,129,0.15)'; };
        syncLatestBtn.onmouseout = function() { syncLatestBtn.style.background = 'rgba(255,255,255,0.08)'; };
        syncLatestBtn.onclick = function() {
          syncLatestBtn.textContent = '⏳ Mengambil data...';
          fetch(appUrl + '/api/sync/' + sessionId)
            .then(function(r) { return r.json(); })
            .then(function(res) {
              if (res.success && res.data) {
                rebuildPanelWithFilledData(currentPanel, res.data, appUrl, sessionId);
              } else {
                alert('Belum ada data baru disinkronkan. Pastikan Anda klik "INJECT TO E-COURT" di tab web asisten terlebih dahulu.');
                syncLatestBtn.textContent = '🔄 Ambil Data Terkini dari Web App';
              }
            })
            .catch(function(err) {
              alert('Gagal mengambil data sinkronisasi: ' + err.message);
              syncLatestBtn.textContent = '🔄 Ambil Data Terkini dari Web App';
            });
        };
        newBody.appendChild(syncLatestBtn);
      }
      
      const backBtn = document.createElement('button');
      backBtn.textContent = '← Paste Teks Manual';
      backBtn.style.cssText = 'background:none;color:#9CA3AF;border:1px solid rgba(255,255,255,0.15);border-radius:8px;padding:8px;font-weight:600;cursor:pointer;transition:all 0.2s;text-align:center;font-size:11px;margin-top:5px;';
      backBtn.onmouseover = function() { backBtn.style.color = '#fff'; backBtn.style.borderColor = 'rgba(255,255,255,0.3)'; };
      backBtn.onmouseout = function() { backBtn.style.color = '#9CA3AF'; backBtn.style.borderColor = 'rgba(255,255,255,0.15)'; };
      backBtn.onclick = function() { rebuildInitialPastePanel(currentPanel); };
      newBody.appendChild(backBtn);

      currentPanel.appendChild(newBody);
      
      setTimeout(function() {
        window.autoFillPassCount = 0;
        runAutoFill();
      }, 500);
    }
`;

/**
 * Helper to safely minify and encode a bookmarklet to a javascript: URL
 * without breaking due to single-line comments.
 */
function minifyAndEncodeBookmarklet(code: string): string {
  const lines = code.split("\n");
  const processedLines = lines.map(line => {
    const commentIndex = line.indexOf("//");
    if (commentIndex !== -1 && !line.includes("://")) {
      return line.substring(0, commentIndex);
    }
    return line;
  });

  const cleanLines = processedLines
    .map(line => line.trim())
    .filter(line => line.length > 0);

  const cleanCode = cleanLines.join("\n");
  return "javascript:" + encodeURIComponent(cleanCode);
}

/**
 * Generates the bookmarklet code for a single-use specific party data payload
 */
export function generateSpecificBookmarklet(data: PartyData, appUrl?: string, sessionId?: string): string {
  const code = `(function() {
    let data = ${JSON.stringify(data)};
    const appUrl = ${appUrl ? `"${appUrl}"` : 'null'};
    const sessionId = ${sessionId ? `"${sessionId}"` : 'null'};
    
    if (document.getElementById('ecourt-autofill-panel')) {
      document.getElementById('ecourt-autofill-panel').remove();
    }
    
    const panel = document.createElement('div');
    panel.id = 'ecourt-autofill-panel';
    panel.style.cssText = 'position:fixed;top:20px;right:20px;width:380px;max-height:95vh;overflow-y:auto;background:rgba(15,23,42,0.96);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:13px;border-radius:16px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.5),0 10px 10px -5px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.15);padding:20px;z-index:999999;backdrop-filter:blur(10px);box-sizing:border-box;pointer-events:auto!important;';
    
    /* Stop event propagation to bypass Bootstrap modal focus trap and e-court keyboard hijacking */
    panel.addEventListener('focusin', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('focus', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keydown', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keyup', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keypress', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('mousedown', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('mouseup', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('click', function(e) { e.stopPropagation(); }, true);

    const activeModal = document.querySelector('.modal-dialog, .modal, [role="dialog"]');
    if (activeModal) {
      activeModal.appendChild(panel);
    } else {
      document.body.appendChild(panel);
    }

    ${SHARED_BOOKMARKLET_FUNCTIONS}

    function rebuildInitialPastePanel(currentPanel) {
      currentPanel.remove();
    }

    function init() {
      /* Tampilkan panel dan lakukan pengisian otomatis secara instan dari data tersemat (embedded) */
      rebuildPanelWithFilledData(panel, data, appUrl, sessionId);

      /* Sinkronisasi data di latar belakang jika tersedia, tanpa memblokir pemuatan panel */
      if (appUrl && sessionId) {
        fetch(appUrl + '/api/sync/' + sessionId)
          .then(function(r) { return r.json(); })
          .then(function(res) {
            if (res.success && res.data) {
              data = res.data;
              rebuildPanelWithFilledData(panel, data, appUrl, sessionId);
            }
          })
          .catch(function(err) {
            console.log('Background sync fetch failed, using embedded:', err);
          });
      }
    }

    init();
  })();`;

  return minifyAndEncodeBookmarklet(code);
}

/**
 * Generates the permanent generic bookmarklet code that stays on the browser,
 * allowing immediate offline paste, parsing, and auto-filling.
 */
export function generateGenericBookmarklet(appUrl: string, sessionId: string): string {
  const code = `(function() {
    if (document.getElementById('ecourt-autofill-panel')) {
      document.getElementById('ecourt-autofill-panel').remove();
    }
    
    const panel = document.createElement('div');
    panel.id = 'ecourt-autofill-panel';
    panel.style.cssText = 'position:fixed;top:20px;right:20px;width:380px;max-height:95vh;overflow-y:auto;background:rgba(15,23,42,0.97);color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:13px;border-radius:16px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.5),0 10px 10px -5px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.2);padding:20px;z-index:999999;backdrop-filter:blur(10px);box-sizing:border-box;display:flex;flex-direction:column;gap:15px;pointer-events:auto!important;';
    
    /* Prevent Bootstrap modal focus trap and e-court keyboard hijacking on typing */
    panel.addEventListener('focusin', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('focus', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keydown', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keyup', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('keypress', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('mousedown', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('mouseup', function(e) { e.stopPropagation(); }, true);
    panel.addEventListener('click', function(e) { e.stopPropagation(); }, true);

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:10px;margin-bottom:0;';
    header.innerHTML = '<h3 style="margin:0;font-size:14px;font-weight:700;color:#10B981;display:flex;align-items:center;gap:6px;">🧙 Raw Data Parser</h3>';
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = 'background:none;border:none;color:#9CA3AF;font-size:16px;cursor:pointer;padding:4px;line-height:1;';
    closeBtn.onclick = function() { panel.remove(); };
    header.appendChild(closeBtn);
    panel.appendChild(header);

    /* Auto insert into active modal or body */
    const activeModal = document.querySelector('.modal-dialog, .modal, [role="dialog"]');
    if (activeModal) {
      activeModal.appendChild(panel);
    } else {
      document.body.appendChild(panel);
    }

    ${SHARED_BOOKMARKLET_FUNCTIONS}

    const container = document.createElement('div');
    container.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

    const label = document.createElement('label');
    label.textContent = 'Paste Raw String Here';
    label.style.cssText = 'font-weight:600;color:#E5E7EB;font-size:12px;';
    container.appendChild(label);

    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Tempel raw string di sini... Contoh: NAMA, tempat tanggal lahir: Surabaya, 01-05-1975, NIK...';
    textarea.style.cssText = 'width:100% !important;height:120px !important;background:rgba(255,255,255,0.08) !important;border:1px solid rgba(255,255,255,0.25) !important;border-radius:8px !important;color:#fff !important;padding:10px !important;font-size:12px !important;font-family:inherit !important;resize:none !important;box-sizing:border-box !important;outline:none !important;pointer-events:auto !important;cursor:text !important;display:block !important;';
    
    textarea.addEventListener('click', function(e) {
      e.stopPropagation();
      textarea.focus();
    }, true);
    container.appendChild(textarea);

    const statusMsg = document.createElement('div');
    statusMsg.style.cssText = 'font-size:11px;color:#9CA3AF;line-height:1.4;';
    statusMsg.textContent = 'Asisten akan mem-parsing data secara langsung dan otomatis mengisikan seluruh formulir pendaftaran.';
    container.appendChild(statusMsg);

    const submitBtn = document.createElement('button');
    submitBtn.textContent = '⚡ Paste Kode';
    submitBtn.style.cssText = 'background:#10B981;color:#fff;border:none;border-radius:8px;padding:12px;font-weight:700;cursor:pointer;transition:all 0.2s;text-align:center;font-size:12px;box-shadow:0 4px 6px -1px rgba(16,185,129,0.3);';
    submitBtn.onmouseover = function() { submitBtn.style.background = '#059669'; };
    submitBtn.onmouseout = function() { submitBtn.style.background = '#10B981'; };
    
    submitBtn.onclick = function() {
      const text = textarea.value.trim();
      if (!text) {
        alert('Teks data pihak tidak boleh kosong!');
        return;
      }
      
      submitBtn.disabled = true;
      submitBtn.textContent = '⏳ MEMPROSES...';
      submitBtn.style.background = '#047857';

      setTimeout(function() {
        try {
          const data = parsePartyText(text);
          submitBtn.style.background = '#10B981';
          submitBtn.disabled = false;
          submitBtn.textContent = '⚡ Paste Kode';
          
          statusMsg.style.color = '#10B981';
          statusMsg.innerHTML = '✓ Berhasil dianalisis! Menyuntikkan data untuk <b>' + data.nama + '</b>...';
          
          rebuildPanelWithFilledData(panel, data, null, null);
        } catch(err) {
          submitBtn.style.background = '#EF4444';
          submitBtn.disabled = false;
          submitBtn.textContent = '❌ COBA LAGI';
          statusMsg.style.color = '#EF4444';
          statusMsg.textContent = 'Gagal: ' + err.message;
        }
      }, 100);
    };

    function rebuildInitialPastePanel(currentPanel) {
      currentPanel.innerHTML = '';
      currentPanel.appendChild(header);
      currentPanel.appendChild(container);
      submitBtn.textContent = '⚡ Paste Kode';
      textarea.value = '';
      statusMsg.style.color = '#9CA3AF';
      statusMsg.textContent = 'Tempelkan teks data secara manual di atas untuk mem-parsing dan melakukan pengisian otomatis.';
    }

    container.appendChild(submitBtn);
    panel.appendChild(container);
  })();`;

  return minifyAndEncodeBookmarklet(code);
}
