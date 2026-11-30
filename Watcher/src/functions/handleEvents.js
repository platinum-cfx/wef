module.exports = (client) => {
    /**
     * Register event modules with the client.
     * @param {Array<object>} eventModules - imported event modules (each with name, optional once, execute)
     */
    client.handleEvents = async (eventModules) => {
        for (const event of eventModules) {
            if (!event || !event.name || typeof event.execute !== 'function') {
                console.error('Skipping invalid event module:', event && event.name);
                continue;
            }
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args, client));
            } else {
                client.on(event.name, (...args) => event.execute(...args, client));
            }
        }
    };
};
