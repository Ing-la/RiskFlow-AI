'use client';

import Image from 'next/image';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeMap = {
  sm: 32,
  md: 40,
  lg: 48,
  xl: 56,
};

export function Logo({ size = 'md', className = '' }: LogoProps) {
  const px = sizeMap[size];
  return (
    <Image
      src="/logo.png"
      alt="RiskFlow AI"
      width={px}
      height={px}
      className={`shrink-0 rounded-xl object-contain ${className}`}
      priority
    />
  );
}
