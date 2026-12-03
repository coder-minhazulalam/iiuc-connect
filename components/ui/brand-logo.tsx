import { useId } from "react";

import { cn } from "@/lib/ui/cn";

/** Animated IIUC Connect brand logo with emblem and optional wordmark. */
export function BrandLogo({
  className,
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const bar1Face = `${uid}-bar1Face`;
  const bar1Side = `${uid}-bar1Side`;
  const bar2Face = `${uid}-bar2Face`;
  const bar2Side = `${uid}-bar2Side`;
  const bar3Face = `${uid}-bar3Face`;
  const bar3Side = `${uid}-bar3Side`;
  const orb3d = `${uid}-orb3d`;
  const crescentMain = `${uid}-crescentMain`;
  const crescentHighlight = `${uid}-crescentHighlight`;
  const connectGrad = `${uid}-connectGrad`;

  return (
    <svg
      aria-hidden="true"
      className={cn("h-9 w-auto shrink-0", className)}
      viewBox={iconOnly ? "0 0 245 220" : "0 0 680 220"}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={bar1Face} x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#fafaf7" />
          <stop offset="100%" stopColor="#e5e7e1" />
        </linearGradient>
        <linearGradient id={bar1Side} x1="0%" x2="0%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#d4d8cf" />
          <stop offset="100%" stopColor="#b8bfb2" />
        </linearGradient>
        <linearGradient id={bar2Face} x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="100%" stopColor="#bbf7d0" />
        </linearGradient>
        <linearGradient id={bar2Side} x1="0%" x2="0%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#86efac" />
          <stop offset="100%" stopColor="#4ade80" />
        </linearGradient>
        <linearGradient id={bar3Face} x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
        <linearGradient id={bar3Side} x1="0%" x2="0%" y1="0%" y2="100%">
          <stop offset="0%" stopColor="#166534" />
          <stop offset="100%" stopColor="#064e3b" />
        </linearGradient>

        <radialGradient cx="35%" cy="30%" id={orb3d} r="65%">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="55%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#064e3b" />
        </radialGradient>

        <linearGradient id={crescentMain} x1="0%" x2="100%" y1="50%" y2="0%">
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="45%" stopColor="#15803d" />
          <stop offset="100%" stopColor="#22c55e" />
        </linearGradient>
        <linearGradient id={crescentHighlight} x1="0%" x2="100%" y1="50%" y2="0%">
          <stop offset="0%" stopColor="#86efac" stopOpacity="0.3" />
          <stop offset="50%" stopColor="#dcfce7" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#4ade80" stopOpacity="0.4" />
        </linearGradient>

        <linearGradient id={connectGrad} x1="0%" x2="100%" y1="0%" y2="0%">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>

        <style>{`
          @keyframes riseBar {
            0% { transform: translateY(28px) scaleY(0.15); opacity: 0; }
            100% { transform: translateY(0) scaleY(1); opacity: 1; }
          }
          @keyframes orbPop {
            0% { transform: scale(0.3); opacity: 0; }
            70% { transform: scale(1.12); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
          @keyframes orbFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-9px); }
          }
          @keyframes crescentSweep {
            0% { opacity: 0; transform: scale(0.88) rotate(-5deg); }
            100% { opacity: 1; transform: scale(1) rotate(0deg); }
          }
          @keyframes dividerGrow {
            0% { transform: scaleY(0); opacity: 0; }
            100% { transform: scaleY(1); opacity: 0.8; }
          }
          @keyframes subtleGlow {
            0%, 100% { filter: drop-shadow(0 0 3px rgba(34, 197, 94, 0.25)); }
            50% { filter: drop-shadow(0 0 10px rgba(74, 222, 128, 0.55)); }
          }
          .${uid}-bar-1 {
            transform-box: fill-box;
            transform-origin: bottom center;
            animation: riseBar 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.25s both;
          }
          .${uid}-bar-2 {
            transform-box: fill-box;
            transform-origin: bottom center;
            animation: riseBar 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.5s both;
          }
          .${uid}-bar-3 {
            transform-box: fill-box;
            transform-origin: bottom center;
            animation: riseBar 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.75s both;
          }
          .${uid}-orb-enter {
            transform-box: fill-box;
            transform-origin: center;
            animation: orbPop 0.95s cubic-bezier(0.34, 1.56, 0.64, 1) 1.0s both;
          }
          .${uid}-orb-loop {
            animation: orbFloat 4.5s ease-in-out 1.95s infinite, subtleGlow 4.5s ease-in-out 1.95s infinite;
          }
          .${uid}-crescent-group {
            transform-box: fill-box;
            transform-origin: center;
            animation: crescentSweep 1.3s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both;
          }
          .${uid}-divider-line {
            transform-box: fill-box;
            transform-origin: center;
            animation: dividerGrow 0.9s ease-out 0.85s both;
          }
          @media (prefers-reduced-motion: reduce) {
            .${uid}-bar-1, .${uid}-bar-2, .${uid}-bar-3, .${uid}-orb-enter,
            .${uid}-orb-loop, .${uid}-crescent-group, .${uid}-divider-line {
              animation: none !important;
              opacity: 1 !important;
              transform: none !important;
            }
          }
        `}</style>
      </defs>

      <g transform="translate(18, 6)">
        <g className={`${uid}-bar-1`}>
          <rect fill={`url(#${bar1Side})`} height="84" rx="19" width="38" x="46" y="84" />
          <rect fill={`url(#${bar1Face})`} height="84" rx="17.5" width="35" x="43" y="84" />
        </g>
        <g className={`${uid}-bar-2`}>
          <rect fill={`url(#${bar2Side})`} height="106" rx="19" width="38" x="94" y="64" />
          <rect fill={`url(#${bar2Face})`} height="106" rx="17.5" width="35" x="91" y="64" />
        </g>
        <g className={`${uid}-bar-3`}>
          <rect fill={`url(#${bar3Side})`} height="128" rx="19" width="38" x="142" y="42" />
          <rect fill={`url(#${bar3Face})`} height="128" rx="17.5" width="35" x="139" y="42" />
        </g>
        <g className={`${uid}-orb-enter`}>
          <circle className={`${uid}-orb-loop`} cx="110" cy="24" fill={`url(#${orb3d})`} r="20" />
        </g>
        <g className={`${uid}-crescent-group`}>
          <path
            d="M 16 102 C 16 164, 62 204, 114 204 C 168 204, 212 160, 214 96 C 202 146, 162 178, 112 178 C 64 178, 28 148, 16 102 Z"
            fill={`url(#${crescentMain})`}
          />
          <path
            d="M 22 114 C 36 156, 70 182, 112 182 C 158 182, 196 154, 210 108 C 194 148, 156 174, 112 174 C 70 174, 36 150, 22 114 Z"
            fill={`url(#${crescentHighlight})`}
          />
        </g>
      </g>

      {!iconOnly && (
        <>
          <path className={`${uid}-divider-line`} d="M 252 38 L 254 110 L 252 182 L 250 110 Z" fill="#22c55e" />

          <text
            fill="#f0fdf4"
            fontFamily="'Plus Jakarta Sans', 'Nunito', 'Inter', system-ui, sans-serif"
            fontSize="76"
            fontWeight="800"
            letterSpacing="-2"
            x="276"
            y="108"
          >
            IIUC
          </text>
          <text
            fill={`url(#${connectGrad})`}
            fontFamily="'Plus Jakarta Sans', 'Nunito', 'Inter', system-ui, sans-serif"
            fontSize="68"
            fontWeight="800"
            letterSpacing="-1.5"
            x="276"
            y="174"
          >
            Connect
          </text>
        </>
      )}
    </svg>
  );
}
