import { useState } from "react";

const ACCENT = "#0066ff";
const GOLD   = "#f59e0b";
const GREEN  = "#10b981";
const DARK   = "#1e293b";
const GRAY   = "#64748b";

const devs = [
  {
    name: "Dhiraj Birajdar",
    role: "Frontend Developer",
    color: ACCENT,
    icon: "⚡",
    links: {
      linkedin:  "https://www.linkedin.com/in/dhiraj-birajdar-b920302aa/",
      instagram: "https://www.instagram.com/dhiraj_birajdar_77/",
      portfolio: "https://my-portfolio-dhiraj-birajdar-77.vercel.app/",
    },
  },
  {
    name: "Ketan Bidave",
    role: "Backend Developer",
    color: GREEN,
    icon: "⚙️",
    links: {
      linkedin:  "https://www.linkedin.com/in/ketan-bidave-08397430a/",
      instagram: "https://www.instagram.com/ketanbidave_06/",
      portfolio: "https://ketanbidave.vercel.app/",
    },
  },
];

function LinkedInIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/>
      <rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
    </svg>
  );
}

function PortfolioIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="2" y1="12" x2="22" y2="12"/>
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
    </svg>
  );
}

function SocialLink({ href, icon, label, color }) {
  const [hovered, setHovered] = useState(false);
  return (
    
     <a href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "inline-flex", alignItems: "center", gap: "5px",
        padding: "6px 12px",
        borderRadius: "20px",
        border: `1.5px solid ${hovered ? color : "#e2eaf6"}`,
        background: hovered ? `${color}10` : "white",
        color: hovered ? color : GRAY,
        fontSize: "11px", fontFamily: "monospace",
        textDecoration: "none", fontWeight: "600",
        transition: "all 0.2s ease",
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {icon}
      <span>{label}</span>
    </a>
  );
}

function DevCard({ dev }) {
  return (
    <div style={{
      flex: "1 1 220px",
      minWidth: 0,
      background: "rgba(255,255,255,0.9)",
      border: `1px solid ${dev.color}22`,
      borderTop: `3px solid ${dev.color}`,
      borderRadius: "14px",
      padding: "20px 20px 18px",
      display: "flex", flexDirection: "column", gap: "12px",
      boxShadow: `0 4px 20px ${dev.color}0d`,
    }}>
      {/* Avatar + name */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div style={{
          width: "44px", height: "44px", borderRadius: "50%",
          background: `linear-gradient(135deg, ${dev.color}22, ${dev.color}44)`,
          border: `2px solid ${dev.color}44`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "20px", flexShrink: 0,
        }}>
          {dev.icon}
        </div>
        <div>
          <div style={{
            fontSize: "14px", fontWeight: "700", color: DARK,
            fontFamily: "'Georgia', serif", lineHeight: 1.2,
          }}>{dev.name}</div>
          <div style={{
            fontSize: "10px", color: dev.color, fontWeight: "700",
            fontFamily: "monospace", letterSpacing: "1.5px",
            textTransform: "uppercase", marginTop: "2px",
          }}>{dev.role}</div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: "1px", background: `linear-gradient(90deg, ${dev.color}33, transparent)` }}/>

      {/* Links */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
        <SocialLink href={dev.links.linkedin}  icon={<LinkedInIcon/>}  label="LinkedIn"  color={dev.color}/>
        <SocialLink href={dev.links.instagram} icon={<InstagramIcon/>} label="Instagram" color={dev.color}/>
        <SocialLink href={dev.links.portfolio} icon={<PortfolioIcon/>} label="Portfolio" color={dev.color}/>
      </div>
    </div>
  );
}

export default function Footer() {
  return (
    <footer style={{
      width: "100%",
      background: "linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%)",
      borderTop: "1px solid #e2eaf6",
      padding: "32px 20px 24px",
      boxSizing: "border-box",
      fontFamily: "monospace",
    }}>
      <div style={{ maxWidth: "720px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>

        {/* Top label */}
        <div style={{ textAlign: "center" }}>
          <span style={{
            fontSize: "10px", letterSpacing: "3px", textTransform: "uppercase",
            color: GRAY, fontWeight: "600",
          }}>
            Built with ❤️ by
          </span>
        </div>

        {/* Dev cards */}
        <div style={{
          display: "flex", flexWrap: "wrap", gap: "16px",
          justifyContent: "center",
        }}>
          {devs.map(dev => <DevCard key={dev.name} dev={dev}/>)}
        </div>

        {/* Divider */}
        <div style={{
          height: "1px",
          background: `linear-gradient(90deg, transparent, ${ACCENT}33, ${GOLD}33, ${GREEN}33, transparent)`,
        }}/>

        {/* Bottom bar */}
        <div style={{
          display: "flex", flexWrap: "wrap",
          justifyContent: "space-between", alignItems: "center",
          gap: "8px",
        }}>
         <span style={{ fontSize: "11px", color: GRAY, letterSpacing: "1px" }}>
  © {new Date().getFullYear()}{" "}
  <a 
    href="#" 
    target="_blank" 
    rel="noopener noreferrer" 
    style={{ 
      color: ACCENT, 
      textDecoration: "none", 
      fontWeight: "bold",
      transition: "opacity 0.2s"
    }}
    onMouseEnter={(e) => e.target.style.opacity = "0.8"}
    onMouseLeave={(e) => e.target.style.opacity = "1"}
  >
    QuizKrida
  </a>
</span>
          
        </div>

      </div>
    </footer>
  );
}