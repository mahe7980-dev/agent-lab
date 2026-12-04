import React from 'react';

export const MarketResearchIllustration: React.FC = () => (
  <svg
    viewBox="0 0 460 190"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-full object-cover"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="mktBg" x1="0" y1="0" x2="460" y2="190" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#EFF6FF" />
        <stop offset="55%" stopColor="#F5F7FF" />
        <stop offset="100%" stopColor="#E0ECFF" />
      </linearGradient>
      <linearGradient id="mktCardShadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#F8FAFC" />
      </linearGradient>
      <linearGradient id="mktBar" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#007AFF" />
        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.65" />
      </linearGradient>
    </defs>

    <rect width="460" height="190" fill="url(#mktBg)" />

    {/* Subtle architectural dot grid */}
    <g opacity="0.28" fill="#64748B">
      {Array.from({ length: 12 }).map((_, col) =>
        Array.from({ length: 5 }).map((__, row) => (
          <circle key={`${col}-${row}`} cx={24 + col * 38} cy={22 + row * 38} r="1.2" />
        ))
      )}
    </g>

    {/* Connecting topology lines */}
    <path
      d="M114 96 C 148 96, 152 62, 186 62"
      stroke="#007AFF"
      strokeWidth="1.5"
      strokeDasharray="4 4"
      opacity="0.45"
    />
    <path
      d="M114 96 C 148 96, 152 132, 186 132"
      stroke="#5856D6"
      strokeWidth="1.5"
      strokeDasharray="4 4"
      opacity="0.4"
    />
    <path
      d="M320 96 L 352 96"
      stroke="#007AFF"
      strokeWidth="1.75"
      opacity="0.55"
    />

    {/* Left MCP Source Card */}
    <rect x="28" y="58" width="86" height="76" rx="14" fill="url(#mktCardShadow)" stroke="#DBEAFE" strokeWidth="1.2" />
    <rect x="42" y="72" width="24" height="24" rx="7" fill="#007AFF" />
    <path d="M49 84H59M54 79V89" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <rect x="42" y="106" width="54" height="6" rx="3" fill="#CBD5E1" />
    <rect x="42" y="117" width="38" height="5" rx="2.5" fill="#E2E8F0" />

    {/* Center Analytics DataTable Preview */}
    <rect x="184" y="30" width="138" height="130" rx="14" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1" />
    <rect x="196" y="42" width="56" height="7" rx="3.5" fill="#1D1D1F" opacity="0.82" />
    <rect x="286" y="41" width="24" height="9" rx="4.5" fill="#DBEAFE" />

    {/* Mini bar chart inside card */}
    <rect x="198" y="88" width="14" height="24" rx="3" fill="#BFDBFE" />
    <rect x="218" y="76" width="14" height="36" rx="3" fill="#93C5FD" />
    <rect x="238" y="64" width="14" height="48" rx="3" fill="url(#mktBar)" />
    <rect x="258" y="80" width="14" height="32" rx="3" fill="#60A5FA" />
    <rect x="278" y="58" width="14" height="54" rx="3" fill="#007AFF" />
    <line x1="196" y1="118" x2="310" y2="118" stroke="#E5E7EB" strokeWidth="1" />

    {/* Table rows */}
    <rect x="196" y="126" width="44" height="5" rx="2.5" fill="#94A3B8" />
    <rect x="274" y="126" width="34" height="5" rx="2.5" fill="#10B981" />
    <rect x="196" y="139" width="58" height="5" rx="2.5" fill="#CBD5E1" />
    <rect x="282" y="139" width="26" height="5" rx="2.5" fill="#3B82F6" />

    {/* Right Verified Output Card */}
    <rect x="352" y="54" width="82" height="84" rx="14" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
    <circle cx="393" cy="84" r="16" fill="#EFF6FF" stroke="#007AFF" strokeWidth="1.5" />
    <path d="M386 84.5L391 89.5L401 79" stroke="#007AFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="369" y="110" width="48" height="6" rx="3" fill="#1E293B" opacity="0.7" />
    <rect x="375" y="121" width="36" height="5" rx="2.5" fill="#94A3B8" opacity="0.6" />
  </svg>
);

export const FullstackDevIllustration: React.FC = () => (
  <svg
    viewBox="0 0 460 190"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-full object-cover"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="devBg" x1="0" y1="0" x2="460" y2="190" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F4F5F7" />
        <stop offset="55%" stopColor="#EEF2F6" />
        <stop offset="100%" stopColor="#E5E9F0" />
      </linearGradient>
    </defs>

    <rect width="460" height="190" fill="url(#devBg)" />

    {/* Architectural hairline grid */}
    <g stroke="#CBD5E1" strokeWidth="0.75" opacity="0.45">
      <line x1="0" y1="48" x2="460" y2="48" />
      <line x1="0" y1="96" x2="460" y2="96" />
      <line x1="0" y1="144" x2="460" y2="144" />
      <line x1="115" y1="0" x2="115" y2="190" />
      <line x1="230" y1="0" x2="230" y2="190" />
      <line x1="345" y1="0" x2="345" y2="190" />
    </g>

    {/* Code Diff Window */}
    <rect x="36" y="28" width="232" height="134" rx="14" fill="#1C1C1E" />
    <circle cx="54" cy="44" r="3.5" fill="#FF5F56" />
    <circle cx="66" cy="44" r="3.5" fill="#FFBD2E" />
    <circle cx="78" cy="44" r="3.5" fill="#27C93F" />
    <rect x="96" y="41" width="72" height="5" rx="2.5" fill="#52525B" />

    {/* Code Diff lines */}
    <rect x="48" y="60" width="208" height="14" rx="4" fill="#EF4444" fillOpacity="0.16" />
    <rect x="56" y="65" width="94" height="4.5" rx="2.2" fill="#FCA5A5" />

    <rect x="48" y="80" width="208" height="14" rx="4" fill="#22C55E" fillOpacity="0.18" />
    <rect x="56" y="85" width="136" height="4.5" rx="2.2" fill="#86EFAC" />

    <rect x="56" y="105" width="112" height="4.5" rx="2.2" fill="#94A3B8" />
    <rect x="56" y="118" width="164" height="4.5" rx="2.2" fill="#64748B" />
    <rect x="56" y="131" width="86" height="4.5" rx="2.2" fill="#38BDF8" />
    <rect x="148" y="131" width="44" height="4.5" rx="2.2" fill="#A5B4FC" />

    {/* Connector Trace Path */}
    <path
      d="M268 95 C 292 95, 294 74, 314 74"
      stroke="#007AFF"
      strokeWidth="1.75"
    />
    <path
      d="M268 95 C 292 95, 294 124, 314 124"
      stroke="#10B981"
      strokeWidth="1.75"
    />

    {/* Right Trace & Approval Cards */}
    <rect x="314" y="42" width="114" height="54" rx="12" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1" />
    <rect x="326" y="54" width="20" height="20" rx="6" fill="#4F46E5" />
    <path d="M332 64L335 67L340 61" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="354" y="57" width="60" height="5.5" rx="2.5" fill="#1D1D1F" opacity="0.82" />
    <rect x="354" y="68" width="42" height="4.5" rx="2.2" fill="#94A3B8" />
    <rect x="326" y="81" width="88" height="4" rx="2" fill="#E5E7EB" />
    <rect x="326" y="81" width="64" height="4" rx="2" fill="#007AFF" />

    <rect x="314" y="106" width="114" height="50" rx="12" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1" />
    <rect x="326" y="118" width="54" height="5.5" rx="2.5" fill="#1D1D1F" opacity="0.8" />
    <rect x="326" y="132" width="42" height="14" rx="7" fill="#007AFF" />
    <rect x="374" y="132" width="42" height="14" rx="7" fill="#F3F4F6" stroke="#E5E7EB" />
  </svg>
);

export const SkillHeaderIllustration: React.FC = () => (
  <svg
    viewBox="0 0 136 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-full"
    aria-hidden="true"
  >
    {/* Flow connector */}
    <path
      d="M78 20H98"
      stroke="#6366F1"
      strokeWidth="1.5"
      strokeDasharray="3 2.5"
      opacity="0.7"
    />

    {/* Compact SKILL.md Card */}
    <rect
      x="6"
      y="4"
      width="72"
      height="32"
      rx="8"
      fill="#FFFFFF"
      stroke="#C7D2FE"
      strokeWidth="1.2"
    />
    <rect x="13" y="10" width="12" height="12" rx="3.5" fill="#4F46E5" />
    <path
      d="M16.5 18.5V13.5L19 16.5L21.5 13.5V18.5"
      stroke="white"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="29" y="12" width="38" height="3.8" rx="1.9" fill="#312E81" opacity="0.78" />
    <circle cx="15.5" cy="28" r="1.8" fill="#4F46E5" />
    <rect x="21" y="26.2" width="42" height="3.5" rx="1.75" fill="#818CF8" opacity="0.4" />

    {/* Verified SOP Node */}
    <circle cx="112" cy="20" r="13" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.2" />
    <circle cx="112" cy="20" r="8.5" fill="#EEF2FF" />
    <path
      d="M108.5 20.2L110.8 22.5L115.8 17.5"
      stroke="#4F46E5"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ConnectorHeaderIllustration: React.FC = () => (
  <svg
    viewBox="0 0 136 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-full"
    aria-hidden="true"
  >
    {/* Transport bridge */}
    <path d="M34 20H54" stroke="#059669" strokeWidth="1.5" opacity="0.7" />
    <path d="M80 20H96" stroke="#10B981" strokeWidth="1.5" strokeDasharray="3 2.5" opacity="0.75" />

    {/* Client Node */}
    <rect
      x="6"
      y="7"
      width="28"
      height="26"
      rx="8"
      fill="#FFFFFF"
      stroke="#A7F3D0"
      strokeWidth="1.2"
    />
    <rect x="13" y="13" width="14" height="14" rx="4" fill="#059669" opacity="0.16" />
    <path
      d="M17 20H23M20 17V23"
      stroke="#059669"
      strokeWidth="1.6"
      strokeLinecap="round"
    />

    {/* Center Auth Shield */}
    <rect x="54" y="6" width="26" height="28" rx="8" fill="#059669" />
    <path
      d="M67 12.5L73.5 15V19.6C73.5 23.4 70.8 26.7 67 27.8C63.2 26.7 60.5 23.4 60.5 19.6V15L67 12.5Z"
      fill="white"
      fillOpacity="0.22"
      stroke="white"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <path
      d="M64.5 20L66.3 21.8L69.8 18.2"
      stroke="white"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* MCP Tool Endpoints */}
    <rect
      x="96"
      y="6"
      width="34"
      height="28"
      rx="8"
      fill="#FFFFFF"
      stroke="#A7F3D0"
      strokeWidth="1.2"
    />
    <circle cx="104" cy="15" r="2" fill="#059669" />
    <rect x="109" y="13.2" width="15" height="3.6" rx="1.8" fill="#065F46" opacity="0.65" />
    <circle cx="104" cy="25" r="2" fill="#D97706" />
    <rect x="109" y="23.2" width="13" height="3.6" rx="1.8" fill="#92400E" opacity="0.5" />
  </svg>
);

export const AgentHeaderIllustration: React.FC = () => (
  <svg
    viewBox="0 0 136 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-full"
    aria-hidden="true"
  >
    {/* Capability branches */}
    <path d="M44 20 C 58 20, 62 9, 76 9" stroke="#007AFF" strokeWidth="1.5" opacity="0.7" />
    <path d="M44 20 H76" stroke="#4F46E5" strokeWidth="1.4" strokeDasharray="2.5 2.5" opacity="0.7" />
    <path d="M44 20 C 58 20, 62 31, 76 31" stroke="#059669" strokeWidth="1.5" opacity="0.7" />

    {/* Agent Hub */}
    <rect
      x="6"
      y="5"
      width="38"
      height="30"
      rx="9"
      fill="#FFFFFF"
      stroke="#BFDBFE"
      strokeWidth="1.2"
    />
    <rect x="13" y="11" width="18" height="18" rx="5.5" fill="#007AFF" />
    <rect x="18" y="16" width="8" height="8" rx="1.8" stroke="white" strokeWidth="1.3" />
    <circle cx="22" cy="20" r="1.3" fill="white" />
    <rect x="34" y="14" width="5" height="12" rx="2.5" fill="#DBEAFE" />

    {/* 3 Compact Capability Pills: Model / Skill / MCP */}
    <rect x="76" y="4" width="54" height="10" rx="5" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1" />
    <circle cx="83" cy="9" r="2.3" fill="#007AFF" />
    <rect x="89" y="7.2" width="33" height="3.5" rx="1.75" fill="#1D1D1F" opacity="0.65" />

    <rect x="76" y="15" width="54" height="10" rx="5" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1" />
    <circle cx="83" cy="20" r="2.3" fill="#4F46E5" />
    <rect x="89" y="18.2" width="28" height="3.5" rx="1.75" fill="#312E81" opacity="0.6" />

    <rect x="76" y="26" width="54" height="10" rx="5" fill="#FFFFFF" stroke="#A7F3D0" strokeWidth="1" />
    <circle cx="83" cy="31" r="2.3" fill="#059669" />
    <rect x="89" y="29.2" width="31" height="3.5" rx="1.75" fill="#065F46" opacity="0.6" />
  </svg>
);
