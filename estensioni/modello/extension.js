// @ts-check
const ailab = require('ailab');

/** @param {import('ailab').ExtensionContext} context */
exports.activate = (context) => {
  const item = ailab.window.createStatusBarItem(ailab.StatusBarAlignment.Right, 0);
  item.text = 'Hello';
  item.tooltip = 'Say hello';
  item.command = 'my-extension.hello';
  item.show();

  context.subscriptions.push(
    item,
    ailab.commands.registerCommand('my-extension.hello', async () => {
      const times = context.globalState.get('times', 0) + 1;
      await context.globalState.update('times', times);
      const answer = await ailab.window.showInformationMessage(`Hello from AI Lab ${ailab.version} (${times})`, 'Again', 'Close');
      if (answer === 'Again') await ailab.commands.executeCommand('my-extension.hello');
    }),
  );
};

exports.deactivate = () => {};
