import ImageComparison from "./ImageComparison";
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { PageHeader, Card, StatusBadge } from "@/components/shared";
import {
  AlertTriangle,
  Loader2,
  Upload,
  Image as ImageIcon,
  Brain,
  Building2,
  Route as Road,
  Users,
} from "lucide-react";
import { Image } from "./shared";
import { useToast } from "@/components/ui/use-toast";

export default function DamageAssessment() {
  const [image, setImage] = useState(null);
  const [imageUrl, setImageUrl] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const analyze = async () => {
    if (!imageUrl) return;
    setLoading(true);
    setAnalysis(null);
    try {
      const res = await base44.integrations.Core.InvokeLLM({
        prompt:
          "Describe only visible signs of potential building damage, standing water, debris and road obstruction. State image limitations and what field checks are needed. Do not infer population affected, injuries, passable routes, damage percentages, identities or dispatch priorities. If unclear say unknown.",
        file_urls: [imageUrl],
        response_json_schema: {
          type: "object",
          properties: {
            visible_evidence: { type: "array", items: { type: "string" } },
            limitations: { type: "string" },
            field_checks: { type: "array", items: { type: "string" } },
          },
        },
      });
      setAnalysis(res);
      toast({ title: "Visual review ready. Verify on site." });
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file) => {
    setImage(null);
    setImageUrl("");
    setAnalysis(null);
    setLoading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setImage(file);
      setImageUrl(file_url);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Damage assessment"
        subtitle="Compare aligned satellite or drone images. Confirm damage with field observations."
        icon={AlertTriangle}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Upload className="w-4 h-4 text-slate-500" /> Upload Imagery
          </h2>

          {!imageUrl ? (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl py-16 cursor-pointer hover:bg-slate-50 transition-colors">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                <ImageIcon className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-sm font-medium text-slate-600">
                Upload satellite or drone image
              </p>
              <p className="text-xs text-slate-400 mt-1">
                JPEG, PNG or WebP up to 5 MB
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={loading}
                className="hidden"
                onChange={(e) =>
                  e.target.files[0] && handleUpload(e.target.files[0])
                }
              />
            </label>
          ) : (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200">
                <Image
                  src={imageUrl}
                  alt="Uploaded imagery"
                  className="w-full max-h-[300px] object-contain"
                />
              </div>
              <div className="flex items-center gap-2">
                {import.meta.env.VITE_PREVIEW !== "true" && <button
                  onClick={analyze}
                  disabled={loading}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-red-500 to-orange-500 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:shadow-lg transition-all"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Analyzing
                      imagery...
                    </>
                  ) : (
                    <>
                      <Brain className="w-4 h-4" /> Run AI Damage Analysis
                    </>
                  )}
                </button>}
                <label className="px-4 py-3 rounded-xl bg-slate-100 text-slate-600 text-sm font-semibold cursor-pointer hover:bg-slate-200">
                  Replace
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={loading}
                    className="hidden"
                    onChange={(e) =>
                      e.target.files[0] && handleUpload(e.target.files[0])
                    }
                  />
                </label>
              </div>
            </div>
          )}

          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Visible features to review
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col items-center text-center">
                <Building2 className="w-5 h-5 text-slate-400 mb-1" />
                <span className="text-xs text-slate-500">
                  Damaged Buildings
                </span>
              </div>
              <div className="flex flex-col items-center text-center">
                <Road className="w-5 h-5 text-slate-400 mb-1" />
                <span className="text-xs text-slate-500">Blocked Roads</span>
              </div>
              <div className="flex flex-col items-center text-center">
                <Users className="w-5 h-5 text-slate-400 mb-1" />
                <span className="text-xs text-slate-500">
                  Access constraints
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Brain className="w-4 h-4 text-red-500" /> Assessment Results
          </h2>

          {!analysis && !loading && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                <AlertTriangle className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-sm text-slate-500">
                Select a current image, then compare an earlier image below. Red pixels indicate visual changes only.
              </p>
            </div>
          )}

          {loading && !analysis && (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-red-500 animate-spin mb-3" />
              <p className="text-sm text-slate-500">Processing image…</p>
            </div>
          )}

          {analysis && (
            <div className="space-y-4 text-sm">
              <h3 className="font-semibold">Possible visible damage</h3>
              {analysis.visible_evidence.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
              <p className="bg-amber-50 rounded-lg p-3">
                {analysis.limitations}
              </p>
              <h3 className="font-semibold">Field checks</h3>
              {analysis.field_checks.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </div>
          )}
        </Card>
      </div>
      {image && <ImageComparison key={imageUrl} image={image} />}
    </div>
  );
}
