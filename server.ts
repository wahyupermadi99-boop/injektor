/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Middleware for parsing JSON body
app.use(express.json());

// Custom CORS middleware to allow bookmarklet access from any origin (including ecourt.mahkamahagung.go.id)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Lazy-loaded Gemini AI client to prevent crash on startup if key is missing
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}


// Helper function to call Gemini generateContent with exponential backoff and model fallback
async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: string;
    config: any;
  },
  maxRetries = 3,
  delayMs = 1500
): Promise<any> {
  let attempt = 0;
  let currentModel = params.model;

  while (attempt <= maxRetries) {
    try {
      console.log(`[Gemini API] Executing attempt ${attempt + 1} with model ${currentModel}`);
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: params.contents,
        config: params.config,
      });
      return response;
    } catch (error: any) {
      attempt++;
      
      const status = error?.status || error?.statusCode || (error?.error && error?.error?.code);
      const message = error?.message || "";
      const errorStr = String(error);

      // Check if it's a rate limit (429) or server unavailable (503)
      const isRateLimitOrServerBusy = 
        status === 503 ||
        status === 429 ||
        status === "UNAVAILABLE" ||
        status === "RESOURCE_EXHAUSTED" ||
        message.includes("503") ||
        message.includes("429") ||
        message.includes("UNAVAILABLE") ||
        message.includes("RESOURCE_EXHAUSTED") ||
        message.includes("high demand") ||
        errorStr.includes("503") ||
        errorStr.includes("429") ||
        errorStr.includes("UNAVAILABLE") ||
        errorStr.includes("RESOURCE_EXHAUSTED") ||
        errorStr.includes("high demand");

      if (attempt > maxRetries || !isRateLimitOrServerBusy) {
        console.error(`[Gemini API] Request failed permanently after ${attempt} attempts. Final model used: ${currentModel}. Error:`, error);
        throw error;
      }

      const backoffDelay = delayMs * Math.pow(2, attempt - 1);
      // Log using console.log to avoid triggering strict stderr trackers while retrying
      console.log(`[Gemini API] Transient status ${status || 'unknown'} encountered. Retrying in ${backoffDelay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, backoffDelay));

      // After 1 failed attempt with gemini-3.5-flash, fall back to gemini-3.1-flash-lite to bypass the high demand
      if (attempt === 1 && currentModel === "gemini-3.5-flash") {
        console.log(`[Gemini API] Switching to backup model gemini-3.1-flash-lite due to high demand on primary.`);
        currentModel = "gemini-3.1-flash-lite";
      }
    }
  }
}

// API endpoint to parse unstructured text with Gemini
app.post("/api/parse", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ success: false, error: "Teks tidak boleh kosong" });
    }

    const ai = getAiClient();

    const systemInstruction = `Anda adalah sistem AI ahli hukum perdata Indonesia yang berspesialisasi dalam menganalisis data pribadi pihak berperkara dari dokumen hukum atau pesan teks tidak terstruktur, lalu memecahnya menjadi format JSON yang sangat akurat untuk formulir e-Court Mahkamah Agung.

Aturan parsing data:
1. Nama: Ambil nama lengkap pihak (contoh: "FATIMAHTUS binti NURALI"). Jika ada "binti" atau "bin", biarkan utuh.
2. Jenis Kelamin: Deteksi otomatis dari kata "binti" (Perempuan) atau "bin" (Laki-laki), atau dari konteks nama/teks. Harus bernilai salah satu dari "Laki-laki" atau "Perempuan".
3. Tempat Lahir: Ambil nama kota/kabupaten tempat lahir (contoh: "Surabaya").
4. Tanggal Lahir: Ambil tanggal lahir dan format ke:
   - 'tanggalLahir': ISO Format "YYYY-MM-DD" (contoh: "1975-05-01")
   - 'tanggalLahirFormatted': format "DD-MM-YYYY" (contoh: "01-05-1975")
   - 'tanggalLahirIndo': format bahasa Indonesia formal (contoh: "01 Mei 1975")
5. NIK: Temukan nomor identitas 16 digit (KTP/NIK).
6. Agama: Isikan nama agama formal (contoh: "Islam", "Kristen", "Katolik", "Hindu", "Budha", "Konghucu").
7. Pendidikan: Isikan tingkat pendidikan terakhir yang tertulis (contoh: "SLTP", "SLTA", "S1", "Diploma", dll.). Sesuaikan dengan kategori e-court umum seperti SD, SLTP, SLTA, D1, D2, D3, S1, S2, S3.
8. Pekerjaan: Ambil data pekerjaan (contoh: "Tidak Bekerja", "PNS", "Wiraswasta", "Karyawan Swasta", dll.).
9. Telepon: Ambil nomor HP/telepon jika tersedia. Bersihkan karakter non-numerik kecuali tanda '+' di depan (contoh: "082138598961").
10. Email: Ambil alamat email jika ada (contoh: "fatimahtus6768f@gmail.com").
11. Alamat Lengkap: Ambil seluruh teks alamat tempat tinggal (contoh: "Dusun Celengan RT 01 RW 04 Desa Tulungrejo Kecamatan Gandusari Kabupaten Blitar").
12. Pecah Alamat: Analisis alamat lengkap tersebut dan pisahkan menjadi bagian-bagian berikut:
    - 'provinsi': Deteksi provinsi berdasarkan kabupaten/kota (contoh: "Jawa Timur" jika ada Blitar).
    - 'kabupaten': Deteksi kabupaten/kota (contoh: "Blitar").
    - 'kecamatan': Deteksi kecamatan (contoh: "Gandusari").
    - 'kelurahan': Deteksi desa/kelurahan (contoh: "Tulungrejo").
    - 'dusun': Cari nama jalan/dusun/kampung (contoh: "Dusun Celengan").
    - 'rt': Nomor RT (contoh: "01").
    - 'rw': Nomor RW (contoh: "04").
13. Status Pihak: Tentukan peran pihak, biasanya tertulis di bagian akhir seperti "sebagai Penggugat", "sebagai Tergugat", "sebagai Pemohon", atau "sebagai Termohon". Harus bernilai salah satu dari "Penggugat", "Tergugat", "Pemohon", "Termohon". Default ke "Penggugat".
14. Jenis Pihak: Default ke "Perorangan" kecuali teks menyebutkan badan hukum/perseroan.
15. Status Kawin: Berdasarkan umur atau konteks jika ada (contoh: "Kawin", "Belum Kawin", "Cerai Hidup", "Cerai Mati"). Default ke "Kawin" atau kosongkan jika tidak diketahui.
16. Warga Negara: Biasanya "Indonesia" atau "WNI" (ubah menjadi "Indonesia" or biarkan kosong jika tidak ada petunjuk).`;

    const userPrompt = `Analisislah teks berikut dan kembalikan data dalam format JSON yang sesuai:
Teks: "${text}"`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nama: { type: Type.STRING, description: "Nama lengkap pihak" },
            tempatLahir: { type: Type.STRING, description: "Kota/Kabupaten tempat lahir" },
            tanggalLahir: { type: Type.STRING, description: "Tanggal lahir format ISO YYYY-MM-DD" },
            tanggalLahirFormatted: { type: Type.STRING, description: "Tanggal lahir format DD-MM-YYYY" },
            tanggalLahirIndo: { type: Type.STRING, description: "Tanggal lahir format Indonesia formal" },
            nik: { type: Type.STRING, description: "Nomor Induk Kependudukan (16 digit)" },
            agama: { type: Type.STRING, description: "Agama pihak" },
            pendidikan: { type: Type.STRING, description: "Tingkat pendidikan (e.g. SD, SLTP, SLTA, S1)" },
            pekerjaan: { type: Type.STRING, description: "Pekerjaan pihak" },
            jenisKelamin: { type: Type.STRING, description: "Jenis kelamin pihak ('Laki-laki' atau 'Perempuan')" },
            telepon: { type: Type.STRING, description: "Nomor telepon / HP" },
            email: { type: Type.STRING, description: "Alamat email" },
            statusKawin: { type: Type.STRING, description: "Status perkawinan ('Kawin', 'Belum Kawin', 'Cerai Hidup', 'Cerai Mati')" },
            wargaNegara: { type: Type.STRING, description: "Kewarganegaraan (default 'Indonesia')" },
            alamatLengkap: { type: Type.STRING, description: "Alamat lengkap pihak" },
            provinsi: { type: Type.STRING, description: "Nama Provinsi" },
            kabupaten: { type: Type.STRING, description: "Nama Kabupaten/Kota" },
            kecamatan: { type: Type.STRING, description: "Nama Kecamatan" },
            kelurahan: { type: Type.STRING, description: "Nama Desa/Kelurahan" },
            dusun: { type: Type.STRING, description: "Nama Dusun/Dukuh/Jalan" },
            rt: { type: Type.STRING, description: "RT" },
            rw: { type: Type.STRING, description: "RW" },
            statusPihak: { type: Type.STRING, description: "Status pihak ('Penggugat', 'Tergugat', 'Pemohon', 'Termohon')" },
            jenisPihak: { type: Type.STRING, description: "Jenis pihak ('Perorangan' atau 'Badan Hukum')" },
          },
          required: [
            "nama",
            "tempatLahir",
            "tanggalLahir",
            "tanggalLahirFormatted",
            "tanggalLahirIndo",
            "nik",
            "agama",
            "pendidikan",
            "pekerjaan",
            "jenisKelamin",
            "telepon",
            "email",
            "statusKawin",
            "wargaNegara",
            "alamatLengkap",
            "provinsi",
            "kabupaten",
            "kecamatan",
            "kelurahan",
            "dusun",
            "rt",
            "rw",
            "statusPihak",
            "jenisPihak",
          ],
        },
      },
    });

    const parsedDataText = response.text;
    if (!parsedDataText) {
      throw new Error("Gagal menerima respons parsing dari model");
    }

    const parsedData = JSON.parse(parsedDataText.trim());
    return res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error("Error parsing party text:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Gagal melakukan analisis data",
    });
  }
});

// In-memory sync store for active bookmarklet data
const syncStore = new Map<string, { data: any; updatedAt: number }>();

// Cleanup old sessions (older than 12 hours) every 1 hour to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  const twelveHours = 12 * 60 * 60 * 1000;
  for (const [key, val] of syncStore.entries()) {
    if (now - val.updatedAt > twelveHours) {
      syncStore.delete(key);
    }
  }
}, 60 * 60 * 1000);

// API endpoint to sync active party data
app.post("/api/sync/:sessionId", (req, res) => {
  try {
    const { sessionId } = req.params;
    const { data } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ success: false, error: "Session ID required" });
    }
    
    syncStore.set(sessionId, {
      data,
      updatedAt: Date.now()
    });
    
    return res.json({ success: true, message: "Data synced successfully" });
  } catch (error: any) {
    console.error("Error in POST /api/sync:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// API endpoint to retrieve synced party data
app.get("/api/sync/:sessionId", (req, res) => {
  try {
    const { sessionId } = req.params;
    
    if (!sessionId) {
      return res.status(400).json({ success: false, error: "Session ID required" });
    }
    
    const session = syncStore.get(sessionId);
    if (!session) {
      return res.status(404).json({ success: false, error: "Data sinkronisasi tidak ditemukan. Silakan klik 'INJECT TO E-COURT' di aplikasi terlebih dahulu." });
    }
    
    // Update timestamp on access to extend lifetime
    session.updatedAt = Date.now();
    
    return res.json({ success: true, data: session.data });
  } catch (error: any) {
    console.error("Error in GET /api/sync:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Setup Vite or static serving based on environment
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
