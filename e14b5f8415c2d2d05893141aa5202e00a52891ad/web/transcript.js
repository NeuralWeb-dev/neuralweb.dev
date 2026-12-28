'use strict';
// Older replies repeated a demo notice on each list item. Omit only that
// sentence at the end of a line. Keep user messages and stored records intact.
function replyText(text){
  return (text??'').replace(/\. No order (?:will be sent|sent)\.$/gm,'.');
}
