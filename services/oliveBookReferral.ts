// Editorial referrals: only known English editions, no visitor identifiers.
export function oliveBookReferral(destination: string, slug: string, title: string) {
  const subject = (slug + ' ' + title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const recipe = destination === 'oppskrifter' || /oppskrift|matlaging|middelhavskjokken|recipe|cooking/.test(subject);
  const oil = /olivenolje|olive.oil|polyfenol|polyphenol|middelhavskost/.test(subject);
  if (!recipe && !oil) return null;
  const book = recipe
    ? { id: 'olive-oil-cookbook', title: 'The Mediterranean Olive Oil Cookbook for Beginners', description: 'Oppskrifter og en praktisk måltidsplan for middelhavskjøkkenet.' }
    : { id: 'the-olive-oil-cure', title: 'The Olive Oil Cure', description: 'En bok om ekstra virgin olivenolje, kvalitet, polyfenoler og middelhavskost.' };
  const url = new URL('https://books.freddybremseth.com/en/book/' + book.id);
  url.search = new URLSearchParams({ utm_source: 'donaanna', utm_medium: 'referral', utm_campaign: 'olive_life', utm_content: recipe ? 'recipe_article' : 'olive_oil_article' }).toString();
  return { ...book, href: url.toString() };
}
