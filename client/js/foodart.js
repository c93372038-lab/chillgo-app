/* Власні ілюстрації їжі: спільні для фону та гри. */
(function () {
  'use strict';
  function svg(body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96">' + body + '</svg>'; }
  window.FoodArt = {
    burger: svg('<path d="M6 21C6 11 14 7 24 7s18 4 18 14z" fill="#F4A64A"/><g fill="#FFF1D0"><ellipse cx="17" cy="14" rx="1.800" ry="1"/><ellipse cx="25" cy="11.500" rx="1.800" ry="1"/><ellipse cx="32" cy="15" rx="1.800" ry="1"/></g><path d="M5 23q4.750-4 9.500 0t9.500 0 9.500 0 9.500 0v3H5z" fill="#4CC38A"/><path d="M8 26h32l-6 6-5-4z" fill="#FFD24A"/><rect x="6" y="27" width="36" height="7" rx="3.500" fill="#7A3E23"/><path d="M7 35h34v2a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#E8933A"/>'),
    fries: svg('<g fill="#FFD24A" stroke="#E9A51F" stroke-width="1"><rect x="12" y="9" width="5" height="22" rx="2" transform="rotate(-12 14 20)"/><rect x="18" y="5" width="5" height="25" rx="2" transform="rotate(-4 20 18)"/><rect x="24" y="7" width="5" height="23" rx="2" transform="rotate(4 26 18)"/><rect x="30" y="8" width="5" height="23" rx="2" transform="rotate(12 32 19)"/></g><path d="M10 21q14 8 28 0l-4 21a3 3 0 0 1-3 2H17a3 3 0 0 1-3-2z" fill="#10B981"/><circle cx="24" cy="34" r="5" fill="#ECFDF5"/><path d="M21.500 34l2 2 3.500-4" fill="none" stroke="#047857" stroke-width="1.800" stroke-linecap="round"/>'),
    shawarma: svg('<g transform="rotate(18 24 24)"><path d="M13 14h22l-6 29a3 3 0 0 1-3 2h-4a3 3 0 0 1-3-2z" fill="#EBC58A"/><path d="M13 15c-1-6 4-8 7-5 1-5 8-6 10-1 4-2 7 1 5 6z" fill="#9A4F2C"/><g fill="#4CC38A"><circle cx="16" cy="13" r="3"/><circle cx="29" cy="11" r="3"/></g><g fill="#EF5B4C"><circle cx="22" cy="10" r="2.800"/><circle cx="33" cy="14" r="2.400"/></g><path d="M15 25h18l-4 18a3 3 0 0 1-3 2h-4a3 3 0 0 1-3-2z" fill="#F3F4F6"/><path d="M16 29h16l-1 5H17z" fill="#FF7A45"/></g>')
  };
})();
