/* بيانات الموقع العام — العنوان والسطر التوضيحي والباسورد */

window.SITE_CONFIG = {
  eyebrow: "محمود",
  title: "مركز التطبيقات",
  subtitle: "كل التطبيقات اللي بنعملها، وكل شغلنا، في مكان واحد: نسخة تحميل وتجربة على المتصفح.",
  footer: "مركز التطبيقات — صفحة خاصة.",

  /* الباسورد متخزن hash مش نص صريح.
     لتغييره: node tools/set-password.mjs "الباسورد الجديد" */
  password: {
    algo: "iterated-sha256",
    iterations: 120000,
    salt: "18e119c3f705a1755f2ba5b2f96e8df9",
    hash: "3391262e8b152ecfad2c40a455f65c3a20524b4e7f7c235ac0b8c01b8498bb8e"
  }
};
