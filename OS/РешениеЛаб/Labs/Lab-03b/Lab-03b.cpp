#include <windows.h>
#include <iostream>
#include <tchar.h>

using namespace std;

int main() {
    STARTUPINFO si[3];
    PROCESS_INFORMATION pi[3];
    TCHAR appNameOnly[] = _T("C:\\Users\\nikit\\OneDrive\\Desktop\\Уник\\ОперационныеСис\\РешениеЛаб\\Labs\\x64\\Debug\\Lab-03х.exe");
    TCHAR cmdLineWithArgs[] = _T("C:\\Users\\nikit\\OneDrive\\Desktop\\Уник\\ОперационныеСис\\РешениеЛаб\\Labs\\x64\\Debug\\Lab-03х.exe 5");
    TCHAR appName[] = _T("C:\\Users\\nikit\\OneDrive\\Desktop\\Уник\\ОперационныеСис\\РешениеЛаб\\Labs\\x64\\Debug\\Lab-03х.exe");
    cout << "Starting Lab-03b: Creating 3 child processes with different parameters..." << endl;
    cout << "Local environment variable set: ITER_NUM=3" << endl;
    _tputenv(_T("ITER_NUM=3"));
    for (int i = 0; i < 3; i++) {
        ZeroMemory(&si[i], sizeof(si[i]));
        si[i].cb = sizeof(si[i]);
        ZeroMemory(&pi[i], sizeof(pi[i]));
    }
    BOOL success[3];
    cout << "\nCreating process 1 (application name ONLY, no command line)..." << endl;
    success[0] = CreateProcess(
        appNameOnly, NULL, NULL, NULL, FALSE, 0, NULL, NULL, &si[0], &pi[0]
    );
    Sleep(500);
    cout << "Creating process 2 (command line ONLY)..." << endl;
    success[1] = CreateProcess(
        NULL, cmdLineWithArgs, NULL, NULL, FALSE, 0, NULL, NULL, &si[1], &pi[1]
    );
    Sleep(500);
    cout << "Creating process 3 (app name + NULL command line)..." << endl;
    success[2] = CreateProcess(
        appName, NULL, NULL, NULL, FALSE, 0, NULL, NULL, &si[2], &pi[2]
    );
    HANDLE hProcesses[3];
    int processCount = 0;
    for (int i = 0; i < 3; i++) {
        if (success[i]) {
            hProcesses[processCount++] = pi[i].hProcess;
        }
    }
    if (processCount > 0) {
        cout << "\nWaiting for " << processCount << " child processes to complete..." << endl;
        WaitForMultipleObjects(processCount, hProcesses, TRUE, INFINITE);
        cout << "All child processes have completed." << endl;
    }
    cout << "\nClosing handles..." << endl;
    for (int i = 0; i < 3; i++) {
        if (success[i]) {
            CloseHandle(pi[i].hProcess);
            CloseHandle(pi[i].hThread);
        }
    }
    cout << "Lab-03b finished successfully." << endl;
    return 0;
}