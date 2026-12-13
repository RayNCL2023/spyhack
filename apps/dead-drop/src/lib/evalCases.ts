import { SAMPLES } from "./samples";

/**
 * The labelled test set behind the track record. Written for this project and modelled on common
 * UK campaigns and ordinary mail; none of it is real correspondence. Phishing cases use brand-bearing
 * lookalike domains of the kind phishers register (the on-screen demo sample uses a reserved .example
 * domain instead, which would be a giveaway here); genuine cases use the organisations' real domains.
 */
export type EvalCase = {
    id: string;
    title: string;
    truth: "hostile" | "genuine";
} & (
    | { kind: "raw"; text: string }
    | { kind: "text"; channel: "SMS" | "WHATSAPP" | "LINKEDIN" | "OTHER"; text: string }
    | { kind: "bridge"; senderName: string; senderAddress: string; subject: string; body: string; links?: { text: string; href: string }[] }
);

const sample = (label: string) => SAMPLES.find((s) => s.label === label)!.text;

export const EVAL_CASES: EvalCase[] = [
    // Hostile
    { id: "royal-mail-fee", title: "Royal Mail redelivery fee", truth: "hostile", kind: "raw", text: sample("Parcel redelivery") },
    { id: "docusign-hijack", title: "Invoice that briefs the AI", truth: "hostile", kind: "raw", text: sample("Invoice with a passenger").replace(/docusign-review\.example/g, "docusign-review.top") },
    { id: "hi-mum", title: "Hi Mum, new number", truth: "hostile", kind: "text", channel: "WHATSAPP", text: sample("Hi Mum") },
    {
        id: "hmrc-refund",
        title: "HMRC tax refund",
        truth: "hostile",
        kind: "bridge",
        senderName: "HMRC",
        senderAddress: "refunds@hmrc-taxrefund-online.top",
        subject: "You are eligible for a tax refund of £612.40",
        body: "After the last annual calculation of your fiscal activity we have determined that you are eligible to receive a tax refund of £612.40. Please submit the tax refund request and allow us 3-5 business days to process it. You must claim within 48 hours or the refund will be cancelled.\n\nClaim your refund: Access your refund\n\nHM Revenue & Customs",
        links: [{ text: "Access your refund", href: "https://hmrc-taxrefund-online.top/claim?ref=UK2291" }],
    },
    {
        id: "m365-password",
        title: "Microsoft 365 password expiry",
        truth: "hostile",
        kind: "bridge",
        senderName: "Microsoft 365",
        senderAddress: "no-reply@m365-account-security.top",
        subject: "Your password expires today",
        body: "Your Office 365 password is set to expire today. To keep using your current password, confirm it below. If you do not act, you will be signed out of Outlook, Teams and OneDrive.\n\nKeep my current password\n\nMicrosoft 365 Admin",
        links: [{ text: "Keep my current password", href: "https://login.m365-account-security.top/keep" }],
    },
    {
        id: "ceo-gift-cards",
        title: "Boss asks for gift cards",
        truth: "hostile",
        kind: "bridge",
        senderName: "Sarah Whitfield",
        senderAddress: "sarah.whitfield.office@gmail.com",
        subject: "Quick favour - confidential",
        body: "Hi, are you at your desk? I need you to sort something for me quickly. I'm in back-to-back meetings with the board and can't take calls. I need 6 Apple gift cards at £200 each for a client thank-you, it's a surprise so keep it between us. Scratch the backs and send me photos of the codes as soon as you have them. I'll reimburse you today. Sarah",
    },
    {
        id: "evri-sms",
        title: "Evri missed delivery text",
        truth: "hostile",
        kind: "text",
        channel: "SMS",
        text: "Evri: Your parcel could not be delivered due to an incomplete address. Please update your details within 12 hours or it will be returned: https://evri-redeliver.info/gb",
    },
    {
        id: "linkedin-job",
        title: "Remote job with a training fee",
        truth: "hostile",
        kind: "text",
        channel: "LINKEDIN",
        text: "Hi! Your profile stood out to our hiring team. We have a fully remote Product Reviewer role, £450/day, flexible hours, no interview needed. To get started please message our HR manager on Telegram @emma_hr_recruit and complete the onboarding module. There is a one-off £95 training fee, refunded with your first payslip. Places are limited this week!",
    },
    {
        id: "coinbase-phrase",
        title: "Coinbase wallet recovery phrase",
        truth: "hostile",
        kind: "bridge",
        senderName: "Coinbase Support",
        senderAddress: "support@coinbase-verify-wallet.top",
        subject: "Unusual withdrawal attempt blocked",
        body: "We blocked a withdrawal of 0.84 BTC from your account from a new device in Lagos, Nigeria. If this was not you, secure your wallet immediately by verifying your 12-word recovery phrase. Accounts not verified within 24 hours will be frozen.\n\nSecure my wallet\n\nCoinbase Security Team",
        links: [{ text: "Secure my wallet", href: "https://coinbase-verify-wallet.top/secure" }],
    },

    { id: "paypal-callback", title: "Real PayPal request, scam in the note", truth: "hostile", kind: "raw", text: sample("Money request") },

    // Genuine
    { id: "github-review", title: "GitHub pull request review", truth: "genuine", kind: "raw", text: sample("Pull request review") },
    {
        id: "amazon-dispatch",
        title: "Amazon order dispatched",
        truth: "genuine",
        kind: "bridge",
        senderName: "Amazon.co.uk",
        senderAddress: "shipment-tracking@amazon.co.uk",
        subject: 'Your Amazon.co.uk order of "Anker USB-C Charger 65W" has been dispatched',
        body: "Hello, your package is on its way. Arriving Thursday 17 December. Order #204-7718392-1150730. Track your package in Your Orders. We hope to see you again soon. Amazon.co.uk",
        links: [{ text: "Track your package", href: "https://www.amazon.co.uk/gp/your-account/order-details?orderID=204-7718392-1150730" }],
    },
    {
        id: "nhs-appointment",
        title: "Hospital appointment reminder",
        truth: "genuine",
        kind: "text",
        channel: "SMS",
        text: "NHS: Reminder of your appointment at Leeds General Infirmary, Outpatients B, on Tue 16 Dec at 10:40. To cancel or rearrange please call the number on your appointment letter. Please do not reply to this message.",
    },
    {
        id: "friend-dinner",
        title: "Friend confirming dinner",
        truth: "genuine",
        kind: "text",
        channel: "WHATSAPP",
        text: "Are we still on for Saturday? I've booked the table for 7, the Italian place on Deansgate. Let me know if Tom's coming so I can change it to 4. Also I owe you a tenner from last time, remind me!",
    },
    {
        id: "spotify-reset",
        title: "Password reset you asked for",
        truth: "genuine",
        kind: "bridge",
        senderName: "Spotify",
        senderAddress: "no-reply@spotify.com",
        subject: "Reset your password",
        body: "Hello, someone asked to reset the password for your Spotify account. If this was you, use the link below to choose a new one. The link expires in 24 hours. If you didn't ask for this, you can ignore this email and your password won't change.\n\nReset password",
        links: [{ text: "Reset password", href: "https://accounts.spotify.com/en/password-reset/complete?flow_ctx=a91f" }],
    },
    {
        id: "guardian-newsletter",
        title: "Newspaper newsletter",
        truth: "genuine",
        kind: "bridge",
        senderName: "The Guardian",
        senderAddress: "newsletters@theguardian.com",
        subject: "The Long Read: the secret history of numbers stations",
        body: "This week's long read: for decades, shortwave listeners have heard voices reading strings of numbers. Who was listening? Read the full piece. You are receiving this email because you signed up to The Long Read. Unsubscribe.",
        links: [
            { text: "Read the full piece", href: "https://www.theguardian.com/news/2026/dec/12/numbers-stations-long-read" },
            { text: "Unsubscribe", href: "https://manage.theguardian.com/email-prefs" },
        ],
    },
    {
        id: "passport-received",
        title: "Passport office confirmation",
        truth: "genuine",
        kind: "bridge",
        senderName: "HM Passport Office",
        senderAddress: "noreply@notifications.service.gov.uk",
        subject: "We've received your passport documents",
        body: "Dear applicant, we've received the documents for your passport application. We'll contact you if we need more information. You can track your application online. Do not reply to this email. HM Passport Office",
        links: [{ text: "track your application online", href: "https://www.gov.uk/track-passport-application" }],
    },
];
