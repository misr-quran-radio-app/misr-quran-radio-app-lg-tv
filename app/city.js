// The city in Egypt that the prayer times are for, and the list to choose it from.
(function () {
  'use strict';

  var STORE_KEY = 'city';
  var COLUMNS = 7; // same as #cities-list in style.css
  // The governorates' capitals, and Sharm El Sheikh. The first is the default.
  var CITIES = [
    { id: 'cairo', name: 'القاهرة', lat: 30.0444, lng: 31.2357 },
    { id: 'giza', name: 'الجيزة', lat: 30.0094, lng: 31.2086 },
    { id: 'alexandria', name: 'الإسكندرية', lat: 31.2018, lng: 29.9158 },
    { id: 'banha', name: 'بنها', lat: 30.4598, lng: 31.1842 },
    { id: 'shibin-el-kom', name: 'شبين الكوم', lat: 30.5526, lng: 31.0090 },
    { id: 'tanta', name: 'طنطا', lat: 30.7885, lng: 31.0019 },
    { id: 'mansoura', name: 'المنصورة', lat: 31.0364, lng: 31.3807 },
    { id: 'zagazig', name: 'الزقازيق', lat: 30.5877, lng: 31.5020 },
    { id: 'damanhur', name: 'دمنهور', lat: 31.0341, lng: 30.4682 },
    { id: 'kafr-el-sheikh', name: 'كفر الشيخ', lat: 31.1117, lng: 30.9399 },
    { id: 'damietta', name: 'دمياط', lat: 31.4165, lng: 31.8133 },
    { id: 'port-said', name: 'بورسعيد', lat: 31.2653, lng: 32.3019 },
    { id: 'ismailia', name: 'الإسماعيلية', lat: 30.6043, lng: 32.2723 },
    { id: 'suez', name: 'السويس', lat: 29.9737, lng: 32.5263 },
    { id: 'faiyum', name: 'الفيوم', lat: 29.3100, lng: 30.8418 },
    { id: 'beni-suef', name: 'بني سويف', lat: 29.0744, lng: 31.0979 },
    { id: 'minya', name: 'المنيا', lat: 28.0919, lng: 30.7581 },
    { id: 'asyut', name: 'أسيوط', lat: 27.1810, lng: 31.1837 },
    { id: 'sohag', name: 'سوهاج', lat: 26.5570, lng: 31.6948 },
    { id: 'qena', name: 'قنا', lat: 26.1642, lng: 32.7267 },
    { id: 'luxor', name: 'الأقصر', lat: 25.6989, lng: 32.6421 },
    { id: 'aswan', name: 'أسوان', lat: 24.0908, lng: 32.8994 },
    { id: 'hurghada', name: 'الغردقة', lat: 27.2574, lng: 33.8129 },
    { id: 'kharga', name: 'الخارجة', lat: 25.4510, lng: 30.5465 },
    { id: 'marsa-matruh', name: 'مرسى مطروح', lat: 31.3529, lng: 27.2373 },
    { id: 'arish', name: 'العريش', lat: 31.1316, lng: 33.7984 },
    { id: 'el-tor', name: 'الطور', lat: 28.2417, lng: 33.6222 },
    { id: 'sharm-el-sheikh', name: 'شرم الشيخ', lat: 27.9158, lng: 34.3300 }
  ];

  var list = document.getElementById('cities-list');
  var names = [document.getElementById('city-name'), document.getElementById('prayers-city')];
  var stored = localStorage.getItem(STORE_KEY);
  var current = CITIES.filter(function (city) { return city.id === stored; })[0] || CITIES[0];

  window.City = {
    current: function () { return current; },
    onChange: function () {} // set in prayers.js
  };

  function render() {
    names.forEach(function (el) { el.textContent = current.name; });
    CITIES.forEach(function (city, i) {
      list.children[i].setAttribute('aria-checked', String(city === current));
    });
  }

  function choose(city) {
    if (city === current) { return; }
    current = city;
    localStorage.setItem(STORE_KEY, city.id);
    render();
    window.City.onChange();
  }

  CITIES.forEach(function (city, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = city.name;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('data-row', String(Math.floor(i / COLUMNS) + 1));
    btn.addEventListener('click', function () { choose(city); });
    list.appendChild(btn);
  });
  render();
}());
