'use client';

import {
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  useEffect,
  useState,
  type ReactNode,
} from 'react';

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

export function Reveal({
  children,
  className,
  delay = 0,
}: RevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const [saveData, setSaveData] = useState(false);
  const reduceMotion = prefersReducedMotion || saveData;

  useEffect(() => {
    const connection = (navigator as NavigatorWithConnection).connection;

    setSaveData(connection?.saveData === true);
  }, []);

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : {
        opacity: 0,
        y: 22,
      }}
      transition={{
        duration: 0.55,
        ease: [0.22, 1, 0.36, 1],
        delay,
      }}
      viewport={{
        amount: 0.16,
        once: true,
      }}
      whileInView={reduceMotion ? undefined : {
        opacity: 1,
        y: 0,
      }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  delay = 0,
}: RevealProps) {
  const prefersReducedMotion = useReducedMotion();
  const [saveData, setSaveData] = useState(false);
  const reduceMotion = prefersReducedMotion || saveData;

  useEffect(() => {
    const connection = (navigator as NavigatorWithConnection).connection;

    setSaveData(connection?.saveData === true);
  }, []);

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : {
        opacity: 0,
        y: 28,
        scale: 0.985,
      }}
      transition={{
        duration: 0.65,
        ease: [0.22, 1, 0.36, 1],
        delay,
      }}
      viewport={{
        amount: 0.24,
        once: true,
      }}
      whileInView={reduceMotion
        ? undefined
        : {
          opacity: 1,
          y: 0,
          scale: 1,
        }}
    >
      {children}
    </motion.div>
  );
}
