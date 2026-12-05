import { Manrope } from 'next/font/google';

// latin-ext has the Serbian letters (č, ć, đ, š, ž).
const manrope = Manrope({ subsets: ['latin', 'latin-ext'], variable: '--font-manrope' });

export const fontVariables = manrope.variable;
