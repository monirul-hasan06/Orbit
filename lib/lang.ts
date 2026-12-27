const bn: Record<string, string> = {
  "Your tests": "আপনার টেস্টগুলো", "Status": "অবস্থা", "Payment": "পেমেন্ট",
  "Open Play Store opt-in link": "Play Store opt-in লিংক খুলুন", "I have opted in on Google Play": "আমি Google Play-তে opt-in করেছি",
  "Today’s task": "আজকের কাজ", "Nothing to upload right now.": "এখন আপলোড করার কিছু নেই।",
  "Send feedback": "ফিডব্যাক পাঠান", "What did you notice?": "কী লক্ষ্য করলেন?", "Send application": "আবেদন পাঠান", "Log out": "লগ আউট",
  "Screenshot for day": "স্ক্রিনশট, দিন", "today ends in": "আজ শেষ হতে বাকি", "Submit screenshot": "স্ক্রিনশট জমা দিন",
  "I used the app for 2 to 3 minutes": "আমি অ্যাপটি ২-৩ মিনিট ব্যবহার করেছি", "I tried today’s task or a feature": "আমি আজকের কাজ বা একটি ফিচার ব্যবহার করেছি",
  "Short note (optional)": "ছোট নোট (ঐচ্ছিক)", "Tap anything private to cover it. Choose the image again to undo.": "ব্যক্তিগত কিছু থাকলে তার ওপর ট্যাপ করে ঢেকে দিন। বাতিল করতে ছবিটি আবার বাছুন।",
  "Your referral link": "আপনার referral লিংক", "Completed referrals": "সফল referral", "Leaderboard": "লিডারবোর্ড", "days": "দিন",
};
export const tr = (lang: string) => (s: string) => (lang === "bn" ? bn[s] ?? s : s);
