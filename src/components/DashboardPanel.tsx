import { motion } from "framer-motion";
import {
  Activity,
  Zap,
  HardDrive,
  TrendingUp,
  Cpu,
  Network,
  Layers,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const metrics = [
  {
    label: "Fluxos de Dados Ativos",
    value: "sem medição",
    icon: Activity,
    color: "text-cyan-400",
    border: "border-cyan-500/30",
  },
  {
    label: "Precisão neural",
    value: "não medida",
    icon: Zap,
    color: "text-orange-400",
    border: "border-orange-500/30",
  },
  {
    label: "Utilização de Memória",
    value: "sem medição",
    icon: HardDrive,
    color: "text-purple-400",
    border: "border-purple-500/30",
  },
  {
    label: "Taxa de Aprendizado",
    value: "sem medição",
    icon: TrendingUp,
    color: "text-green-400",
    border: "border-green-500/30",
  },
];

type ApiStatus = "verificando" | "online" | "offline";

// Arte decorativa sem métricas: rede neural vetorial, sem números embutidos.
function BioneuralArt({ className = "" }: { className?: string }) {
  const nodes: Array<[number, number, number]> = [
    [60, 90, 5], [150, 50, 4], [240, 110, 6], [330, 60, 4], [420, 100, 5],
    [110, 160, 4], [210, 190, 5], [320, 170, 4], [430, 180, 6], [520, 90, 4],
    [560, 170, 5], [480, 40, 3], [40, 180, 3], [600, 60, 3],
  ];
  const links: Array<[number, number]> = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [9, 13], [0, 5], [5, 6],
    [6, 7], [7, 8], [8, 10], [2, 6], [2, 7], [4, 8], [1, 11], [11, 9],
    [5, 12], [6, 2], [7, 4],
  ];
  return (
    <svg
      viewBox="0 0 640 240"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="bioneural-glow" cx="50%" cy="45%" r="75%">
          <stop offset="0%" stopColor="#164e63" />
          <stop offset="55%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#000000" />
        </radialGradient>
      </defs>
      <rect width="640" height="240" fill="url(#bioneural-glow)" />
      {links.map(([a, b], i) => (
        <line
          key={i}
          x1={nodes[a][0]} y1={nodes[a][1]}
          x2={nodes[b][0]} y2={nodes[b][1]}
          stroke={i % 3 === 0 ? "#a855f7" : "#22d3ee"}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
      ))}
      {nodes.map(([x, y, r], i) => (
        <circle
          key={i}
          cx={x} cy={y} r={r}
          fill={i % 4 === 0 ? "#c084fc" : "#67e8f9"}
          fillOpacity="0.9"
        />
      ))}
    </svg>
  );
}

export default function DashboardPanel({ apiStatus = "verificando", providers }: { apiStatus?: ApiStatus; providers?: Record<string, string> }) {
  const systemStatus = [
    { name: "API (Render)", state: apiStatus },
    { name: "OCR", state: providers?.ocr || "—" },
    { name: "ASR", state: providers?.asr || "—" },
    { name: "Correção", state: providers?.correction || "—" },
  ];
  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20">
        <BioneuralArt className="w-full h-48 sm:h-56 opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
          <h2 className="text-xl sm:text-2xl font-bold text-white font-display tracking-wide">
            Plataforma de Inteligência Bioneural
          </h2>
          <p className="text-sm text-zinc-300 mt-1">
            Leitura, análise, detecção e correção universal de dados
          </p>
        </div>
        <div className="absolute top-3 right-3">
          <Badge variant={apiStatus === "online" ? "success" : "secondary"} className="gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${apiStatus === "online" ? "bg-green-400" : apiStatus === "verificando" ? "bg-yellow-400 animate-pulse" : "bg-zinc-500"}`} />
            {apiStatus === "online" ? "API online" : apiStatus === "verificando" ? "Verificando API…" : "API offline"}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className={`card-glow p-4 border ${m.border}`}
          >
            <div className="flex items-center gap-2 mb-2">
              <m.icon className={`h-4 w-4 ${m.color}`} />
              <span className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider">
                {m.label}
              </span>
            </div>
            <p className={`text-2xl sm:text-3xl font-bold font-mono ${m.color}`}>
              {m.value}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card-glow p-5">
          <div className="flex items-center gap-2 mb-4">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-medium text-zinc-200">Status do Sistema</h3>
          </div>
          <div className="space-y-3">
            {systemStatus.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">{s.name}</span>
                <span className="text-cyan-400 font-mono">{s.state}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card-glow overflow-hidden relative min-h-[200px]">
          <BioneuralArt className="absolute inset-0 w-full h-full opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-transparent to-purple-950/40" />
          <div className="absolute bottom-4 left-4 right-4">
            <div className="flex items-center gap-2 mb-1">
              <Network className="h-4 w-4 text-purple-400" />
              <span className="text-xs text-zinc-300 font-mono">Bioneural Core v0.3</span>
            </div>
            <p className="text-sm text-zinc-200">
              Processamento em tempo real · Multimodal · Spiking Neural Networks
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            icon: Layers,
            title: "Leitor Multimodal",
            desc: "PDF, imagem, áudio e texto",
          },
          {
            icon: Zap,
            title: "Correção Neural",
            desc: "OCR, ortografia e contexto",
          },
          {
            icon: Network,
            title: "Motor Bioneural",
            desc: "Rede neural animada ao vivo",
          },
        ].map((a) => (
          <div
            key={a.title}
            className="card-glow p-4 hover:border-cyan-500/40 transition-colors cursor-default"
          >
            <a.icon className="h-5 w-5 text-cyan-400 mb-2" />
            <p className="text-sm font-medium text-zinc-200">{a.title}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{a.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
