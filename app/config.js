// If the station changes its addresses, update them here.
window.APP_CONFIG = {
  streamUrl: 'https://service.webvideocore.net/CL1olYogIrDWvwqiIKK7eCxOS4PStqG9DuEjAr2ZjZQtvS3d4y9r0cvRhvS17SGN/a_7a4vuubc6mo8.m3u8',
  scheduleUrl: 'https://api.misrquran.gov.eg/api/RadioProgrammeSchedule/GetByDay',
  // Prayer times for Cairo. For another city in Egypt, change lat and lng.
  prayersUrl: 'https://api.misrquran.gov.eg/api/PrayerTimes/GetTodaysTimes?lat=30.0444&lng=31.2357&dayLightSaving=false&timezone=Africa/Cairo',
  // The Hijri date is calculated. If it differs from the date announced in
  // Egypt after a moon sighting, set this to 1 or -1.
  hijriOffsetDays: 0
};
