// The handful of on-screen words the tests rely on, in [en, es-AR] like game/i18n.ts. If the game's copy changes
// (a rename, a rewrite by the dialogue agent), update it here: it is the one place the tests depend on wording.
// Everything else is asserted on game state (game.inspect().state) instead of on text.
export type Lang = 'en' | 'es';

export const S = {
  titleLine1: { en: 'RIGHT OF', es: 'DERECHO DE' },
  titleLine2: { en: 'ADMISSION', es: 'ADMISIÓN' },
  start: { en: 'Start', es: 'Empezar' },
  how: { en: 'How to Play', es: 'Cómo se juega' },
  // the language button is labelled with the language it switches TO
  langButton: { en: 'Español (AR)', es: 'English' },
  teamsTitle: { en: 'CHOOSE YOUR CLUB', es: 'ELEGÍ TU CLUB' },
  confirm: { en: 'Confirm', es: 'Confirmar' },
  pauseTitle: { en: 'Paused', es: 'Pausa' },
  resume: { en: 'Resume', es: 'Seguir' },
  restart: { en: 'Restart Run', es: 'Empezar de nuevo' },
  mainMenu: { en: 'Main menu', es: 'Menú principal' },
  leaveTitle: { en: 'Leave the run?', es: '¿Salir de la partida?' },
  leave: { en: 'Leave', es: 'Salir' },
  cancel: { en: 'Cancel', es: 'Cancelar' },
  continue: { en: 'Continue', es: 'Seguir' },
  finish: { en: 'Finish the season', es: 'Terminar la temporada' },
  playAgain: { en: 'Play again', es: 'Jugar de nuevo' },
  ledgerTitle: { en: /END OF DAY (\d+)/, es: /FIN DE LA FECHA (\d+)/ },
  slipWrongDeny: { en: 'Denied a fan with valid papers', es: 'Rechazaste a un hincha con los papeles en regla' },
  slipMissed: { en: /^Missed: /, es: /^Se te pasó: / },
  slipWarning1: { en: 'WARNING 1 OF 2', es: 'ADVERTENCIA 1 DE 2' },
  slipDocked: { en: /WAGES DOCKED -5/, es: /DESCUENTO -5/ },
  endHeadDismissed: { en: 'BOOTH CLERK DISMISSED', es: 'DESPIDEN AL BOLETERO' },
  endHeadTrip: { en: 'I WAS THERE', es: 'ESTUVE AHÍ' },
  endHeadTv: { en: 'WATCHED IT ON TV', es: 'LA VI POR LA TELE' },
  shareTapa: { en: 'Share front page', es: 'Compartir tapa' },
  daysWorked: { en: /DAYS WORKED: (\d+)/, es: /FECHAS TRABAJADAS: (\d+)/ },
  upgradeFaster: { en: 'Faster Stamp', es: 'Sello rápido' },
} as const;

export const word = <K extends keyof typeof S>(k: K, lang: Lang): (typeof S)[K][Lang] => S[k][lang];
