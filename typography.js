// Keep short Russian prepositions and conjunctions with the word that follows.
const shortWords = /(^|[^\p{L}\p{N}])((?:и|а|но|или|в|во|на|до|по|из|от|за|с|со|у|о|об|обо|к|ко|для|при|без|под|над|про|через|как|что))([ \t\r\n]+)(?=[\p{L}\p{N}])/giu;
const skippedTags = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'TEXTAREA', 'PRE', 'CODE', 'SVG']);

function keepShortWordsWithNext(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest('script,style,template,textarea,pre,code,svg,[contenteditable]')) return;
    const original = node.nodeValue;
    const updated = original.replace(shortWords, '$1$2\u00a0');
    if (updated !== original) node.nodeValue = updated;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || skippedTags.has(node.tagName)) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  textNodes.forEach(keepShortWordsWithNext);
}

keepShortWordsWithNext(document.body);
new MutationObserver(records => {
  for (const record of records) {
    if (record.type === 'characterData') keepShortWordsWithNext(record.target);
    else record.addedNodes.forEach(keepShortWordsWithNext);
  }
}).observe(document.body, {subtree:true, childList:true, characterData:true});
