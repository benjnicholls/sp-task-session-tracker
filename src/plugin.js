const tracker = createTracker(PluginAPI);
let queue = Promise.resolve();

function enqueue(work) {
  queue = queue.then(work).catch(() => {
    PluginAPI.showSnack({
      type: 'ERROR',
      msg: 'Task Session Tracker could not read or save sessions. Check your recorded times.'
    });
  });
  return queue;
}

PluginAPI.onReady(() => enqueue(tracker.initialize));
PluginAPI.registerHook('currentTaskChange', ({ current, previous }) => {
  const at = Date.now();
  return enqueue(() => tracker.change({ current, previous }, at));
});
PluginAPI.registerHeaderButton({
  label: 'Task Session Tracker',
  icon: 'schedule',
  onClick: () => PluginAPI.showIndexHtmlAsView()
});
