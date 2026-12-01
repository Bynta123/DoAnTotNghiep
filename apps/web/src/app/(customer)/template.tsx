import React from 'react';
import { PageTransition } from '../../components/motion/PageTransition';

export default function CustomerTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageTransition className="flex-1 flex flex-col">{children}</PageTransition>;
}
