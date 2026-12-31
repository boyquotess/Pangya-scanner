const DEFAULT_CLUBS = {
  "1W": 300,
  "2W": 270,
  "3W": 250,
  "2I": 220,
  "3I": 210,
  "4I": 200,
  "5I": 190,
  "6I": 180,
  "7I": 170,
  "8I": 160,
  "9I": 150,
  "PW": 140,
  "SW": 120
};

const STORAGE_KEYS = {
  CLUBS: "pangya_scanner_clubs_v1",
  WEB_URL: "pangya_scanner_web_url_v1"
};

window.AppStorage = {
  getClubs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CLUBS);
      if (!raw) return { ...DEFAULT_CLUBS };
      return { ...DEFAULT_CLUBS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_CLUBS };
    }
  },
  saveClubs(clubs) {
    localStorage.setItem(STORAGE_KEYS.CLUBS, JSON.stringify(clubs));
  },
  resetClubs() {
    localStorage.setItem(STORAGE_KEYS.CLUBS, JSON.stringify(DEFAULT_CLUBS));
    return { ...DEFAULT_CLUBS };
  },
  getWebUrl() {
    return localStorage.getItem(STORAGE_KEYS.WEB_URL) || "https://player66cal.ngrok.pro/";
  },
  saveWebUrl(url) {
    localStorage.setItem(STORAGE_KEYS.WEB_URL, url.trim());
  }
};
