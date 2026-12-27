#import <AppKit/AppKit.h>

// Resolve resources at launch so the signed bundle can move independently.
int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSURL *runtime = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"workbench"];
        NSString *entry = [runtime URLByAppendingPathComponent:@"启动星火工坊.command"].path;
        BOOL headless = argc == 2 && strcmp(argv[1], "--no-open") == 0;
        NSTask *task = [NSTask new];
        task.currentDirectoryURL = runtime;
        NSMutableDictionary *env = [NSProcessInfo.processInfo.environment mutableCopy];
        BOOL bundled = [NSBundle.mainBundle objectForInfoDictionaryKey:@"XinghuoNodeVersion"] != nil;
        if (bundled) {
            // Launch the signed helper directly, even when the user's shell is
            // configured to load global Node modules or an incompatible Node.
            NSURL *helper = [NSBundle.mainBundle.bundleURL URLByAppendingPathComponent:@"Contents/Helpers/node"];
            task.executableURL = helper;
            task.arguments = headless ? @[@"launch.mjs", @"--no-open"] : @[@"launch.mjs"];
            [env removeObjectForKey:@"NODE_OPTIONS"];
            [env removeObjectForKey:@"NODE_PATH"];
            env[@"PATH"] = [NSString stringWithFormat:@"%@:%@", helper.URLByDeletingLastPathComponent.path,
                            env[@"PATH"] ?: @"/usr/bin:/bin:/usr/sbin:/sbin"];
        } else {
            task.executableURL = [NSURL fileURLWithPath:@"/bin/zsh"];
            task.arguments = headless ? @[@"-f", entry, @"--no-open"] : @[@"-f", entry];
        }
        if (![env[@"GUILD_DATA"] length]) {
            env[@"GUILD_DATA"] = [NSHomeDirectory() stringByAppendingPathComponent:
                @"Library/Application Support/星火工坊"];
        }
        task.environment = env;
        task.standardInput = NSFileHandle.fileHandleWithNullDevice;
        if (!headless) task.standardOutput = NSFileHandle.fileHandleWithNullDevice;
        NSPipe *diagnostic = [NSPipe pipe];
        task.standardError = diagnostic;
        NSError *problem = nil;
        NSString *message = nil;
        if ([task launchAndReturnError:&problem]) {
            NSData *data = diagnostic.fileHandleForReading.readDataToEndOfFile;
            [task waitUntilExit];
            if (task.terminationStatus == 0) return 0;
            message = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        } else {
            message = problem.localizedDescription;
        }
        BOOL chinese = [NSLocale.preferredLanguages.firstObject hasPrefix:@"zh"];
        if (!message.length) {
            message = chinese ? @"请检查应用是否完整，以及本机数据目录的写入权限。"
                              : @"Check the app contents and write access to the local data folder.";
        }
        if (bundled && problem) {
            message = chinese ? @"请从可信来源重新复制完整应用。内置运行环境无法启动。"
                              : @"The bundled runtime could not start. Copy the whole app again from a trusted source.";
        }
        if (headless) {
            fprintf(stderr, "%s\n", message.UTF8String);
            return 1;
        }
        [NSApplication sharedApplication];
        [NSApp activateIgnoringOtherApps:YES];
        NSAlert *alert = [NSAlert new];
        alert.messageText = chinese ? @"星火工坊未能启动" : @"Xinghuo Gongfang could not start";
        alert.informativeText = message;
        [alert runModal];
        return 1;
    }
}
