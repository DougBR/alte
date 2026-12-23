const FRIENDLY = ["Revanche?", "Moleza!", "gg easy", "Essa foi mole", "Belas jogadas", "Vamos de novo", "Nunca desista!"];
const WIN = ["Nossa, parabéns!!!", "Jogou muito!", "Aula de velha!", "Tá voando, hein?"];
const LOSS = ["Perdeu, mané :/", "Quase!", "Hoje não deu…", "Bora de revanche?"];
const DRAW = ["Deu velha!"];

export const LEVEL_NAMES = { low: "Fácil", middle: "Ok", high: "Brabo", super: "Gênio" };
export const VARIANT_NAMES = { classic: "Clássico", infinite: "Infinito" };
export const RESULT_NAMES = { win: "Vitória", draw: "Velha", loss: "Derrota" };
export const PIECE_NAMES = { O: "Bolinha", X: "Xis" };

/** Same words for the same match, so re-renders don't reshuffle them. */
const pick = (options, id) => options[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % options.length];

export const endMessage = (result, id) => pick({ win: WIN, loss: LOSS, draw: DRAW, friendly: FRIENDLY }[result], id);

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const formatDate = (time) => DATE.format(time);
export const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");
