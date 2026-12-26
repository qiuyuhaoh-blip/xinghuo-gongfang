#import <AppKit/AppKit.h>

// Resolve resources at launch so the signed bundle can move independently.
int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSURL *runtime = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"workbench"];
        NSString *entry = [runtime URLByAppendingPathComponent:@"启动星火工坊.command"].path;
        BOOL headless = argc == 2 && strcmp(argv[1], "--no-open") == 0;
        NSTask *task = [NSTask new];
        task.executableURL = [NSURL fileURLWithPath:@"/bin/zsh"];
        task.arguments = headless ? @[@"-f", entry, @"--no-open"] : @[@"-f", entry];
        task.currentDirectoryURL = runtime;
        NSMutableDictionary *env = [NSProcessInfo.processInfo.environment mutableCopy];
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
        if (!message.length) message = @"请检查 Node.js 版本及数据目录的写入权限。";
        if (headless) {
            fprintf(stderr, "%s\n", message.UTF8String);
            return 1;
        }
        [NSApplication sharedApplication];
        [NSApp activateIgnoringOtherApps:YES];
        NSAlert *alert = [NSAlert new];
        alert.messageText = @"星火工坊未能启动";
        alert.informativeText = message;
        [alert runModal];
        return 1;
    }
}
