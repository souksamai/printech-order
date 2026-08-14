import React from 'react';

interface PrintechLogoProps {
  className?: string;
}

export default function PrintechLogo({ className = "w-10 h-10" }: PrintechLogoProps) {
  return (
    <svg 
      viewBox="0 0 512 512" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Solid Red Circle */}
      <circle cx="256" cy="256" r="240" fill="#FF0000" />
      
      {/* Top Paper */}
      <rect x="176" y="112" width="160" height="70" rx="6" fill="white" />
      
      {/* Main Printer Box */}
      <path 
        d="M140 160C140 148.954 148.954 140 160 140H352C363.046 140 372 148.954 372 160V250C372 261.046 363.046 270 352 270H160C148.954 270 140 261.046 140 250V160Z" 
        fill="white" 
      />
      
      {/* Printer top cut separation */}
      <rect x="160" y="154" width="192" height="6" fill="#FF0000" />
      
      {/* Printer detail: Red horizontal exit slit */}
      <rect x="170" y="248" width="172" height="8" fill="#FF0000" />
      
      {/* Buttons/LEDs on the right side of the printer front */}
      <rect x="284" y="204" width="22" height="10" rx="5" fill="#FF0000" />
      <rect x="318" y="204" width="22" height="10" rx="5" fill="#FF0000" />

      {/* Output paper emerging from the bottom slot */}
      <path d="M174 256H338V310H174V256Z" fill="white" />
      
      {/* Printed lines on paper */}
      <rect x="186" y="270" width="140" height="4" fill="#FF0000" />
      <rect x="186" y="280" width="140" height="4" fill="#FF0000" />
      <rect x="186" y="290" width="110" height="4" fill="#FF0000" />
      
      {/* Text inside the red circle underneath the printer */}
      <text 
        x="256" 
        y="352" 
        fill="white" 
        fontFamily="system-ui, -apple-system, sans-serif" 
        fontWeight="900" 
        fontSize="44" 
        textAnchor="middle" 
        letterSpacing="-1"
      >
        ປຣິນເທັກ
      </text>
      <text 
        x="256" 
        y="405" 
        fill="white" 
        fontFamily="system-ui, -apple-system, sans-serif" 
        fontWeight="900" 
        fontSize="46" 
        textAnchor="middle" 
        letterSpacing="0"
      >
        Printech
      </text>
    </svg>
  );
}
