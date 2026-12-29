/**
 * @file
 * Restores text selection inside Highlight.js code blocks while keeping the
 * copy button.
 *
 * Problem:
 *   The highlight_js contrib module (highlight-custom.js) wraps every <code>
 *   block in a .code-container whose click handler hijacks ANY click on the
 *   block to "copy all", and clipboard.js then clears the selection
 *   (e.clearSelection()). That makes it impossible to select individual
 *   words/lines inside a code block.
 *
 * Fix (theme-level, does not edit contrib files so updates are safe):
 *   1. Remove the .code-container click hijack -> clicking the code selects
 *      text normally. The copy button is bound directly, so it keeps working.
 *   2. Upgrade the .copy-btn <div> to a real <button> (keyboard focusable,
 *      announced to screen readers).
 *   3. Copy via clipboard.js with a success handler that shows a brief
 *      "Copied!" message but does NOT clear the reader's text selection.
 *
 * This behavior is order-independent: it processes existing .code-container
 * elements and watches for new ones (highlight_js may add them before or after
 * this behavior runs), so it works regardless of load order.
 */

/* global ClipboardJS */
(function ($, Drupal, once) {
  function fixContainer(container) {
    const $container = $(container);

    // 1. Remove the contrib copy-all click hijack. Clicks inside the code
    // block now place a cursor / drag-select text normally instead of copying
    // the whole block. clipboard.js is bound to the .copy-btn element itself,
    // not via container delegation, so the copy button keeps working.
    $container.off('click');

    const $btn = $container.find('.copy-btn');
    if (!$btn.length || $btn.is('button')) {
      return;
    }

    // 2. Upgrade the copy button from a <div> to a real <button>. Replacing
    // the node also detaches contrib's clipboard.js binding from the old
    // element, so we can bind our own copy logic that does not clearSelection.
    const $button = $('<button type="button" class="copy-btn" aria-label="Copy code block"></button>');
    $button.attr('style', $btn.attr('style') || '');
    $button.text($btn.text() || 'Copy');
    if ($btn.attr('data-clipboard-target')) {
      $button.attr('data-clipboard-target', $btn.attr('data-clipboard-target'));
    }
    $btn.replaceWith($button);

    const button = $button.get(0);

    const showCopiedMessage = (text) => {
      const $message = $(button).siblings('.copy-message');
      $message.text(text);
      setTimeout(() => { $message.text(''); }, 2000);
    };

    // 3. Bind copy to clipboard.js with a success handler that shows a brief
    // "Copied!" message but does NOT clear the reader's text selection.
    const clipboard = new ClipboardJS(button);
    clipboard.on('success', () => {
      showCopiedMessage('Copied!');
    });
  }

  function process(context) {
    once('code-selection-fix', '.code-container', context).forEach(fixContainer);
  }

  Drupal.behaviors.codeSelectionFix = {
    attach(context) {
      process(context);

      // Watch for .code-container elements added after this behavior runs so
      // the hijack is neutralized no matter whether highlight_js runs before
      // or after this behavior.
      const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType !== 1) {
              continue;
            }
            if (node.matches && node.matches('.code-container')) {
              fixContainer(node);
            }
            if (node.querySelectorAll) {
              node.querySelectorAll('.code-container').forEach(fixContainer);
            }
          }
        }
      });
      if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
      }
    },
  };
})(jQuery, Drupal, once);
