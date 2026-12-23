// Nicknames are public, so the plainly offensive ones are refused. It is a first barrier: people report the rest.
const ANYWHERE = [
  "caralho", "buceta", "boceta", "arrombad", "viado", "vagabund", "punheta", "xoxota", "foder", "fodase",
  "fuck", "nigger", "nigga", "faggot", "bitch", "whore", "hitler", "porn", "pedophil", "pedofil", "estupr",
  "mierda", "pendej", "maricon", "cabron", "chinga",
  "putain", "connard", "encule", "salope",
  "操你", "傻逼", "妈的", "鸡巴", "婊子", "चूतिया", "मादरचोद", "भोसड़", "रंडी", "chutiya", "madarchod", "شرموط", "كسمك", "منيوك",
];
const WHOLE_WORDS = ["puta", "puto", "cu", "cuzao", "pau no cu", "merda", "porra", "bosta", "shit", "cunt", "cock", "slut", "rape", "kkk", "sexo", "pute", "nazi", "rapist"];
const LOOKALIKES = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t" };

const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{Script=Inherited}/gu, "").normalize("NFC");
const spelled = (text) => plain(text).replace(/[013457]/g, (digit) => LOOKALIKES[digit]);
const joined = (text) => text.replace(/[ _.-]/g, "");

export function isOffensive(name) {
  const words = ` ${spelled(name).replace(/[ _.-]+/g, " ")} `;
  return ANYWHERE.some((term) => joined(spelled(name)).includes(plain(term))) || WHOLE_WORDS.some((term) => words.includes(` ${term} `));
}
