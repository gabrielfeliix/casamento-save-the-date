// O dia do casamento na agenda do celular. O arquivo é montado aqui mesmo, sem passar por nenhum serviço de fora.
import { CASAMENTO } from '../../compartilhado/casamento.js';

const emUTC = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const limpo = (t: string) => t.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

export function guardarNaAgenda(nota: string) {
  // sem hora de acabar: ela não foi combinada com ninguém
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gabriel e Dayseanne//Casamento//PT-BR', 'BEGIN:VEVENT', `UID:casamento-${CASAMENTO.dia}@gabriel-e-dayseanne`, `DTSTAMP:${emUTC(new Date())}`,
    `DTSTART:${emUTC(new Date(CASAMENTO.comeca))}`, `SUMMARY:${limpo(`Casamento de ${CASAMENTO.noivos}`)}`, `LOCATION:${limpo(`${CASAMENTO.lugar}, ${CASAMENTO.endereco}`)}`, `DESCRIPTION:${limpo(nota)}`,
    ...['P7D', 'P1D'].flatMap((antes) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpo(`Casamento de ${CASAMENTO.noivos}`)}`, `TRIGGER:-${antes}`, 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR'];
  const url = URL.createObjectURL(new Blob([linhas.join('\r\n')], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
  a.href = url; a.download = 'casamento-gabriel-e-dayseanne.ics';
  (document.querySelector('dialog[open]') ?? document.body).append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
