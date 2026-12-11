# Release builds are shrunk with R8. Capacitor's own rules (kept plugins, @PluginMethod and @ActivityCallback
# methods) come with the library; the app's plugin is kept by them too. Nothing else is called by name.
# Hide the original source file names in stack traces.
-renamesourcefileattribute SourceFile
