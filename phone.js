// The country code list before a phone number, on the contact form and the Careers page
const addCountryCodes = (() => {
  // "ID name code", from A to Z. USA is first, so it is chosen until the visitor picks another one
  const COUNTRIES = ("US USA 1"
    + "|AF Afghanistan 93|AX Åland Islands 358|AL Albania 355|DZ Algeria 213|AS American Samoa 1|AD Andorra 376"
    + "|AO Angola 244|AI Anguilla 1|AG Antigua and Barbuda 1|AR Argentina 54|AM Armenia 374|AW Aruba 297|AU Australia 61"
    + "|AT Austria 43|AZ Azerbaijan 994|BS Bahamas 1|BH Bahrain 973|BD Bangladesh 880|BB Barbados 1|BY Belarus 375"
    + "|BE Belgium 32|BZ Belize 501|BJ Benin 229|BM Bermuda 1|BT Bhutan 975|BO Bolivia 591|BA Bosnia and Herzegovina 387"
    + "|BW Botswana 267|BR Brazil 55|VG British Virgin Islands 1|BN Brunei 673|BG Bulgaria 359|BF Burkina Faso 226"
    + "|BI Burundi 257|KH Cambodia 855|CM Cameroon 237|CA Canada 1|CV Cape Verde 238|BQ Caribbean Netherlands 599"
    + "|KY Cayman Islands 1|CF Central African Republic 236|TD Chad 235|CL Chile 56|CN China 86|CO Colombia 57"
    + "|KM Comoros 269|CD Congo (DRC) 243|CG Congo (Republic) 242|CK Cook Islands 682|CR Costa Rica 506"
    + "|CI Côte d’Ivoire 225|HR Croatia 385|CU Cuba 53|CW Curaçao 599|CY Cyprus 357|CZ Czechia 420|DK Denmark 45"
    + "|DJ Djibouti 253|DM Dominica 1|DO Dominican Republic 1|EC Ecuador 593|EG Egypt 20|SV El Salvador 503"
    + "|GQ Equatorial Guinea 240|ER Eritrea 291|EE Estonia 372|SZ Eswatini 268|ET Ethiopia 251|FK Falkland Islands 500"
    + "|FO Faroe Islands 298|FJ Fiji 679|FI Finland 358|FR France 33|GF French Guiana 594|PF French Polynesia 689"
    + "|GA Gabon 241|GM Gambia 220|GE Georgia 995|DE Germany 49|GH Ghana 233|GI Gibraltar 350|GR Greece 30"
    + "|GL Greenland 299|GD Grenada 1|GP Guadeloupe 590|GU Guam 1|GT Guatemala 502|GG Guernsey 44|GN Guinea 224"
    + "|GW Guinea-Bissau 245|GY Guyana 592|HT Haiti 509|HN Honduras 504|HK Hong Kong 852|HU Hungary 36|IS Iceland 354"
    + "|IN India 91|ID Indonesia 62|IR Iran 98|IQ Iraq 964|IE Ireland 353|IM Isle of Man 44|IL Israel 972|IT Italy 39"
    + "|JM Jamaica 1|JP Japan 81|JE Jersey 44|JO Jordan 962|KZ Kazakhstan 7|KE Kenya 254|KI Kiribati 686|XK Kosovo 383"
    + "|KW Kuwait 965|KG Kyrgyzstan 996|LA Laos 856|LV Latvia 371|LB Lebanon 961|LS Lesotho 266|LR Liberia 231"
    + "|LY Libya 218|LI Liechtenstein 423|LT Lithuania 370|LU Luxembourg 352|MO Macau 853|MG Madagascar 261"
    + "|MW Malawi 265|MY Malaysia 60|MV Maldives 960|ML Mali 223|MT Malta 356|MH Marshall Islands 692|MQ Martinique 596"
    + "|MR Mauritania 222|MU Mauritius 230|YT Mayotte 262|MX Mexico 52|FM Micronesia 691|MD Moldova 373|MC Monaco 377"
    + "|MN Mongolia 976|ME Montenegro 382|MS Montserrat 1|MA Morocco 212|MZ Mozambique 258|MM Myanmar 95|NA Namibia 264"
    + "|NR Nauru 674|NP Nepal 977|NL Netherlands 31|NC New Caledonia 687|NZ New Zealand 64|NI Nicaragua 505|NE Niger 227"
    + "|NG Nigeria 234|NU Niue 683|KP North Korea 850|MK North Macedonia 389|MP Northern Mariana Islands 1|NO Norway 47"
    + "|OM Oman 968|PK Pakistan 92|PW Palau 680|PS Palestine 970|PA Panama 507|PG Papua New Guinea 675|PY Paraguay 595"
    + "|PE Peru 51|PH Philippines 63|PL Poland 48|PT Portugal 351|PR Puerto Rico 1|QA Qatar 974|RE Réunion 262"
    + "|RO Romania 40|RU Russia 7|RW Rwanda 250|SH Saint Helena 290|KN Saint Kitts and Nevis 1|LC Saint Lucia 1"
    + "|MF Saint Martin 590|PM Saint Pierre and Miquelon 508|VC Saint Vincent and the Grenadines 1|WS Samoa 685"
    + "|SM San Marino 378|ST São Tomé and Príncipe 239|SA Saudi Arabia 966|SN Senegal 221|RS Serbia 381"
    + "|SC Seychelles 248|SL Sierra Leone 232|SG Singapore 65|SX Sint Maarten 1|SK Slovakia 421|SI Slovenia 386"
    + "|SB Solomon Islands 677|SO Somalia 252|ZA South Africa 27|KR South Korea 82|SS South Sudan 211|ES Spain 34"
    + "|LK Sri Lanka 94|SD Sudan 249|SR Suriname 597|SE Sweden 46|CH Switzerland 41|SY Syria 963|TW Taiwan 886"
    + "|TJ Tajikistan 992|TZ Tanzania 255|TH Thailand 66|TL Timor-Leste 670|TG Togo 228|TK Tokelau 690|TO Tonga 676"
    + "|TT Trinidad and Tobago 1|TN Tunisia 216|TR Turkey 90|TM Turkmenistan 993|TC Turks and Caicos Islands 1"
    + "|TV Tuvalu 688|UG Uganda 256|UA Ukraine 380|AE United Arab Emirates 971|GB United Kingdom 44|UY Uruguay 598"
    + "|VI US Virgin Islands 1|UZ Uzbekistan 998|VU Vanuatu 678|VA Vatican City 39|VE Venezuela 58|VN Vietnam 84"
    + "|WF Wallis and Futuna 681|EH Western Sahara 212|YE Yemen 967|ZM Zambia 260|ZW Zimbabwe 263")
    .split("|").map((item) => ({ id: item.slice(0, 2), name: item.slice(3, item.lastIndexOf(" ")), code: item.slice(item.lastIndexOf(" ") + 1) }));
  // Several countries share these codes, so this is the one to choose for a number that starts with +44, for example
  const MAIN_COUNTRY = { 1: "US", 7: "RU", 39: "IT", 44: "GB", 212: "MA", 262: "RE", 358: "FI", 590: "GP", 599: "CW" };

  // In these countries a number starts with 0 only when you call from inside the country, so the 0 is left out after the
  // code: 07911 123456 in the UK is +44 7911 123456. Some others, such as Italy, keep it, so they aren't listed
  const DROPS_ZERO = new Set(("20 27 31 32 33 40 41 43 44 46 49 60 61 62 63 64 66 81 82 84 86 90 91 92 94 "
    + "233 234 254 353 358 380 880 886 966 971 972 977").split(" "));
  // How many digits a number has after the code, where that is always the same. A longer number
  // that starts with the code had the code typed twice, such as 91 98765 43210 with India chosen
  const DIGITS = { 27: 9, 31: 9, 33: 9, 34: 9, 44: 10, 48: 9, 52: 10, 61: 9, 65: 8, 91: 10, 92: 10, 234: 10, 971: 9 };

  // Each flag is made of two special letters: U and S for the USA. Windows shows the letters
  const flag = (id) => String.fromCodePoint(...[...id].map((letter) => 127397 + letter.charCodeAt(0)));

  // Puts the list before a phone field. "full" gives both parts, such as "+1 (214) 555-0100", or nothing when it is empty
  return (phone, id) => {
    const country = document.createElement("select");
    country.append(...COUNTRIES.map((one) => new Option(`${one.name} ${flag(one.id)} +${one.code}`, one.id)));
    Object.assign(country, { id, autocomplete: "tel-country-code" });
    country.setAttribute("aria-label", "Country code");
    Object.assign(phone, {
      autocomplete: "tel-national", maxLength: 25,
      pattern: "(?:[+\\(\\)\\.\\- ]*[0-9]){5,15}[+\\(\\)\\.\\- ]*(?:[ ,]*(?:[xX#]|[eE][xX][tT]\\.?) *[0-9]{1,6})?",
      title: "Enter the number. You can use spaces, -, ( ) and dots, and add an extension such as x12.",
    });
    const pair = document.createElement("div");
    pair.className = "phone-pair";
    phone.before(pair);
    pair.append(country, phone);

    const code = () => COUNTRIES[country.selectedIndex].code;
    const digits = () => phone.value.replace(/(x|#|ext).*$/i, "").replace(/\D/g, "");
    // Takes the first digits off, with the signs before and between them
    const cut = (count) => { phone.value = phone.value.replace(new RegExp(`^(?:\\D*\\d){${count}}[\\s.\\-)]*`), ""); };

    function tidy() {
      // Numbers copied from a phone's contacts can hold invisible characters and special dashes
      const text = phone.value
        .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
        .replace(/[\u2010-\u2015\u2212]/g, "-")
        .replace(/\s/g, " ")
        .trim();
      if (text !== phone.value) phone.value = text;
      // Someone may type the code too, and phones fill it in by themselves. Then it is chosen in the list instead
      if (/^(\+|00)/.test(phone.value)) {
        if (!phone.value.startsWith("+")) cut(2);
        const number = digits();
        const found = COUNTRIES.filter((one) => number.startsWith(one.code)).sort((a, b) => b.code.length - a.code.length)[0];
        if (found) {
          if (found.code !== code()) country.value = MAIN_COUNTRY[found.code] || found.id;
          cut(found.code.length);
        }
      } else if (code() === "1" && /^1\d{10}$/.test(digits())) {
        cut(1);
      } else if (DIGITS[code()] && new RegExp(`^${code()}0?\\d{${DIGITS[code()]}}$`).test(digits())) {
        cut(code().length);
      }
      if (DROPS_ZERO.has(code()) && /^0[1-9]/.test(digits())) cut(1);
      check();
      // No country has this code, so nobody could call the number back
      if (phone.value.startsWith("+")) phone.setCustomValidity("Check the country code after the +, or remove the + and choose the country in the list.");
    }

    // Numbers with +1 always have 10 digits
    function check() {
      const text = phone.value.trim();
      const isWrong = code() === "1" && text && !/^(\+|00)/.test(text) && !/^1?[2-9]\d{9}$/.test(digits());
      phone.setCustomValidity(isWrong ? "Enter 10 digits, starting with the area code. For another country, choose its code first." : "");
    }

    phone.addEventListener("input", check);
    phone.addEventListener("change", tidy);
    country.addEventListener("change", check);

    return { tidy, full: () => { tidy(); return phone.value && `+${code()} ${phone.value}`; } };
  };
})();
