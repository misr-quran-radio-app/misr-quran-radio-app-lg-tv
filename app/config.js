// If the station changes its addresses, update them here.
window.APP_CONFIG = {
  streamUrl: 'https://service.webvideocore.net/CL1olYogIrDWvwqiIKK7eCxOS4PStqG9DuEjAr2ZjZQtvS3d4y9r0cvRhvS17SGN/a_7a4vuubc6mo8.m3u8',
  scheduleUrl: 'https://api.misrquran.gov.eg/api/RadioProgrammeSchedule/GetByDay',
  // The chosen city's lat and lng are added to this. The cities are in city.js.
  prayersUrl: 'https://api.misrquran.gov.eg/api/PrayerTimes/GetTodaysTimes?dayLightSaving=false&timezone=Africa/Cairo',
  // The Hijri date is calculated. If it differs from the date announced in
  // Egypt after a moon sighting, set this to 1 or -1.
  hijriOffsetDays: 0
};
