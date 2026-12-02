import { createHmac } from 'node:crypto';

// Nøkkelen er en egen Nais-secret. Den skal bare leses her på serveren og aldri sendes til nettleseren.
const nøkkelnavn = 'INNBLIKK_NAVIDENT_SALT';

export function hentAnalyseId(navIdent: string): string | undefined {
    const nøkkel = process.env[nøkkelnavn];
    if (!nøkkel) return undefined;
    return lagAnalyseId(navIdent, new Date(), nøkkel);
}

// Datoen er med så saksbehandleren får ny id hver dag. Bare bokstaver, fordi personvernfilteret i Innblikk fjerner sifferrekker.
export function lagAnalyseId(navIdent: string, tidspunkt: Date, nøkkel: string): string {
    const hex = createHmac('sha256', nøkkel)
        .update(`${navIdent}:${norskDato(tidspunkt)}`)
        .digest('hex')
        .slice(0, 32);
    return hex.replace(/[0-9a-f]/g, (tegn) => 'abcdefghijklmnop'[parseInt(tegn, 16)]!);
}

function norskDato(tidspunkt: Date): string {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(tidspunkt).replaceAll('-', '');
}
