/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { 
  FileText, 
  HelpCircle, 
  Copy, 
  Check, 
  Download, 
  Sparkles, 
  AlertCircle, 
  RefreshCw, 
  ChevronRight, 
  MapPin, 
  User, 
  Phone, 
  Mail, 
  BookOpen, 
  Briefcase, 
  Calendar,
  Layers,
  ArrowRight,
  Maximize2,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { PartyData, ParseResponse } from "./types";
import { generateSpecificBookmarklet } from "./utils/bookmarklet";
import { TEXT_TEMPLATES } from "./utils/templates";
import { parsePartyText } from "./utils/parser";

export default function App() {
  const [rawText, setRawText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<PartyData | null>(null);
  const [copiedSpecific, setCopiedSpecific] = useState(false);
  const [copiedFromLeft, setCopiedFromLeft] = useState(false);
  const [activeTab, setActiveTab] = useState<"identitas" | "alamat" | "kontak" | "perkara">("identitas");
  const [hoveredField, setHoveredField] = useState<string | null>(null);
  const [appUrl, setAppUrl] = useState("");
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [syncSessionId, setSyncSessionId] = useState("");
  const [bookmarkTab, setBookmarkTab] = useState<"instant" | "drag" | "mobile">("instant");

  // Auto-detect the appURL for generating the generic bookmarklet
  useEffect(() => {
    // In production, the backend might be served from APP_URL.
    // In development or in the iframe, window.location.origin is usually the current hosted URL.
    setAppUrl(window.location.origin);

    let sid = localStorage.getItem("ecourt_sync_session_id");
    if (!sid) {
      sid = Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem("ecourt_sync_session_id", sid);
    }
    setSyncSessionId(sid);
  }, []);

  // Synchronize parsedData to backend whenever it changes
  useEffect(() => {
    if (parsedData && syncSessionId) {
      fetch(`/api/sync/${syncSessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: parsedData })
      }).catch(err => console.error("Error syncing to backend:", err));
    }
  }, [parsedData, syncSessionId]);

  const handleLoadTemplate = (text: string) => {
    setRawText(text);
    setError(null);
  };

  const handleParseAndCopyText = async () => {
    if (!rawText.trim()) {
      setError("Silakan tempel teks data pihak terlebih dahulu.");
      return;
    }

    setIsLoading(true);
    setError(null);

    // Parse instantly on client-side
    setTimeout(() => {
      try {
        const parsed = parsePartyText(rawText);
        setParsedData(parsed);
        setActiveTab("identitas"); // Reset to first tab on new parse

        // Generate bookmarklet and copy directly to clipboard
        const bcode = generateSpecificBookmarklet(parsed, appUrl, syncSessionId);
        navigator.clipboard.writeText(bcode);

        setCopiedFromLeft(true);
        setTimeout(() => setCopiedFromLeft(false), 3000);
      } catch (err: any) {
        console.error(err);
        setError("Gagal memproses data. Silakan periksa kembali teks input Anda.");
      } finally {
        setIsLoading(false);
      }
    }, 100);
  };

  const handleFieldChange = (key: keyof PartyData, value: string) => {
    if (!parsedData) return;
    setParsedData({
      ...parsedData,
      [key]: value,
    });
  };

  const specificBookmarklet = parsedData ? generateSpecificBookmarklet(parsedData, appUrl, syncSessionId) : "";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSpecific(true);
    setTimeout(() => setCopiedSpecific(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-emerald-100 selection:text-emerald-800">
      {/* Top Navigation Bar */}
      <nav className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-700 rounded flex items-center justify-center text-white font-bold text-sm">MA</div>
          <h1 className="text-lg font-semibold tracking-tight text-emerald-900 flex items-center gap-1.5">
            e-Court Party Automator
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-bold uppercase rounded tracking-wider">v2.4.0</span>
          </h1>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
            <span className="text-sm text-slate-500 font-medium italic">E-Court Portal Connected</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600">
            <User className="w-4.5 h-4.5" />
          </div>
        </div>
      </nav>

      {/* Main Body / Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Panel: Data Input (Span 5) */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col gap-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Raw Data Parser</h2>
              <button 
                onClick={() => setRawText("")} 
                className="text-emerald-600 text-xs font-semibold hover:underline cursor-pointer"
              >
                Clear All
              </button>
            </div>



            {/* Input Area */}
            <div className="relative mt-1">
              <label className="absolute -top-2 left-3 px-1 bg-white text-[10px] font-bold text-slate-400 uppercase tracking-wider">Paste Raw String Here</label>
              <textarea
                id="raw-text"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Contoh: FATIMAHTUS binti NURALI, tempat tanggal lahir: Surabaya, 01 Mei 1975, NIK 3578084188710005, agama Islam, pendidikan SLTP, pekerjaan Tidak Bekerja, tempat tinggal di Dusun Celengan..."
                className="w-full h-48 p-4 pt-5 border border-slate-200 rounded-lg bg-slate-50 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-none leading-relaxed text-slate-700"
              />
            </div>

            {/* Submit Action Button */}
            <button
              onClick={handleParseAndCopyText}
              disabled={isLoading || !rawText.trim()}
              className={`w-full py-4 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                copiedFromLeft
                  ? "bg-emerald-700 text-white shadow-emerald-700/20"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
              }`}
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin text-white" />
                  Memecah & Menyalin Kode...
                </>
              ) : copiedFromLeft ? (
                <>
                  <Check className="w-5 h-5 text-white" />
                  KODE PENGISI OTOMATIS TERSALIN!
                </>
              ) : (
                <>
                  <Copy className="w-5 h-5" />
                  Salin Kode Pengisian Otomatis
                </>
              )}
            </button>

            {/* Error Notification */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Instruction Warning Card */}
            <div className="p-4 bg-emerald-50 border border-emerald-100/50 rounded-xl">
              <p className="text-[11px] leading-normal text-emerald-800">
                <span className="font-bold uppercase block mb-1 tracking-tighter">Cara Instan:</span>
                Tempel teks data pihak di atas, lalu klik <b>Salin Kode Pengisian Otomatis</b>. Sistem akan otomatis memproses data dan menyalin kode asisten langsung ke clipboard Anda!
              </p>
            </div>
          </aside>

          {/* RIGHT SIDE: Status Pengisian (Span 7) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 flex flex-col gap-6">
              
              {/* Dynamic Status / Success Banner */}
              {parsedData ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-5 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-3 text-emerald-800"
                >
                  <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 animate-bounce" />
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-950">
                      Data Pihak Berhasil Diproses!
                    </h4>
                    <p className="text-xs text-emerald-800/90 mt-1.5 leading-relaxed">
                      Kode pengisian otomatis untuk <strong className="font-bold text-emerald-950">{parsedData.nama}</strong> ({parsedData.statusPihak || "Penggugat"}) telah berhasil disalin langsung ke clipboard Anda!
                    </p>
                    <div className="mt-4 flex gap-2">
                      <button 
                        onClick={() => copyToClipboard(specificBookmarklet)}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedSpecific ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Tersalin!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Salin Ulang Kode Bookmarklet
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="p-5 bg-slate-50 border border-slate-100 rounded-xl flex items-start gap-3 text-slate-600">
                  <HelpCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                      Asisten Pengisian Otomatis Instan
                    </h4>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Tempel teks data pihak tidak terstruktur di sebelah kiri dan klik <b>Salin Kode Pengisian Otomatis</b>. Sistem akan otomatis memecah data dan menyalin script bookmarklet asisten langsung ke clipboard Anda.
                    </p>
                  </div>
                </div>
              )}

            </div>
          </div>

        </div>

      </main>

      {/* Elegant Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-slate-400 text-xs">
          <div>© {new Date().getFullYear()} Pengisi Data Pihak E-Court.</div>
        </div>
      </footer>

    </div>
  );
}
