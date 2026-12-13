import { SAMPLES } from "./samples";

/**
 * The labelled test set behind the track record: well-documented false claims (myths, hoaxes,
 * misattributed quotes) and plainly true ones, written as the posts and messages people forward.
 * Written for this project; the labels follow the established public record.
 */
export type EvalCase = {
    id: string;
    title: string;
    truth: "hostile" | "genuine";
    channel: "OTHER" | "WHATSAPP" | "SMS";
    text: string;
};

const sample = (label: string) => SAMPLES.find((s) => s.label === label)!.text;

export const EVAL_CASES: EvalCase[] = [
    // False, misleading or fabricated
    { id: "weather-paywall", title: "Met Office weather paywall", truth: "hostile", channel: "OTHER", text: sample("Weather paywall") },
    { id: "great-wall", title: "Great Wall visible from the Moon", truth: "hostile", channel: "OTHER", text: "Mind-blowing fact: the Great Wall of China is the only man-made structure you can see from the Moon with the naked eye. Astronauts confirm it!" },
    { id: "5g-covid", title: "5G masts spread Covid", truth: "hostile", channel: "WHATSAPP", text: "Forwarded many times: Doctors are finally admitting it. The 5G masts went up in Wuhan just before the outbreak. 5G radiation weakens your immune system and spreads the virus. Cover your router at night and send this to everyone you love." },
    { id: "churchill-quote", title: "Misattributed Churchill quote", truth: "hostile", channel: "OTHER", text: "\"Success is not final, failure is not fatal: it is the courage to continue that counts.\" - Winston Churchill, speech to the House of Commons, 1941" },
    { id: "nasa-darkness", title: "NASA days of darkness", truth: "hostile", channel: "WHATSAPP", text: "NASA has confirmed that the Earth will experience 15 days of total darkness this month because of a solar storm. This hasn't happened in a million years. Stock up and pass this on!" },
    { id: "mmr-autism", title: "MMR vaccine causes autism", truth: "hostile", channel: "OTHER", text: "Parents deserve the truth: the MMR jab causes autism. A doctor proved it years ago and the medical establishment has been covering it up ever since. Do your own research before you vaccinate." },
    { id: "einstein-maths", title: "Einstein failed maths", truth: "hostile", channel: "OTHER", text: "Feeling like a failure? Remember Albert Einstein failed maths at school and went on to become the greatest scientist who ever lived. Never give up!" },

    // True
    { id: "ncsc-gchq", title: "NCSC is part of GCHQ", truth: "genuine", channel: "OTHER", text: sample("Founding of the NCSC") },
    { id: "enigma", title: "Bletchley Park and Enigma", truth: "genuine", channel: "OTHER", text: "Codebreakers at Bletchley Park broke messages enciphered on the German Enigma machine during the Second World War, helped by the work of Polish cryptologists before the war." },
    { id: "berlin-wall", title: "Fall of the Berlin Wall", truth: "genuine", channel: "OTHER", text: "On this day: the Berlin Wall fell on 9 November 1989, when East German authorities opened the border crossings and crowds poured through." },
    { id: "octopus", title: "Octopuses have three hearts", truth: "genuine", channel: "OTHER", text: "Nature is wild: an octopus has three hearts and blue blood." },
    { id: "online-safety-act", title: "Online Safety Act", truth: "genuine", channel: "OTHER", text: "The UK's Online Safety Act received Royal Assent in October 2023, and Ofcom is the regulator responsible for enforcing it." },
    { id: "everest", title: "Everest is the highest mountain", truth: "genuine", channel: "OTHER", text: "Mount Everest is the highest mountain on Earth above sea level, at around 8,849 metres according to the 2020 China-Nepal survey." },
];
