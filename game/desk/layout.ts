// Where everything sits on the 720×1280 booth screen.
export const W = 720, H = 1280;
export const HUD_H = 96;
export const VIEW = { x: 360, y: 281 };            // the stadium through the window (600×360)
export const FAN_POS = { x: 360, y: 322 };
export const BUBBLE_POS = { x: 360, y: 150 };
export const QUEUE_Y = 330;
// Desk E, "Boletería de barrio": no turnstile, the whole lower screen is the booth worker's own desk (a shelf wall with the info slate, the pass tray, a leather pad, and the button tray with the stamp plates)
export const SLATE = { x: 129, y: 489, w: 462, h: 87 };        // the chalk info slate: rival, match day, stadium, province
export const TRAY = { x: 132, y: 579, w: 462, h: 66 };   // the pass tray, and where papers are slid back
export const TRAY_Y = 609;
export const TRAY_SCALE = 0.3;
export const DESK_TOP = 650, DESK_BOTTOM = 1044;           // the leather pad (x 9-711, y 648-1047)
export const DESK_LEFT = 20;
export const DESK_SLOTS = [{ x: 200, y: 775 }, { x: 200, y: 935 }, { x: 520, y: 790 }, { x: 520, y: 950 }, { x: 360, y: 865 }];
export const PASSES_TAB = { x: 486, y: 627, w: 108, h: 27 };   // the green PASES tab on the pad's top edge
export const BANNER = { x: 360, y: 1083 };                    // the prompt banner (702x60): two lines of text at y 1066 / 1092
export const PLATES = { approve: { x: 114, y: 1203 }, book: { x: 360, y: 1203 }, deny: { x: 606, y: 1203 } };   // the button tray's plates; their labels sit at y 1265
export const PLATE_LABEL_Y = 1265;
export const STAMP_POS = { approve: { x: 110, y: 1182 }, deny: { x: 610, y: 1182 } };
export const BOOK_POS = { x: 360, y: 1190 };
export const BOOK_OPEN = { x: 530, y: 842 };
export const PRINTER_POS = { x: 652, y: 516 };
export const RADIO_POS = { x: 60, y: 516 };
export const LAMP_POS = { x: 664, y: 715 };   // the right edge of the pad
export const SLIP_FROM = { x: 600, y: 520 }, SLIP_TO = { x: 600, y: 690 };
