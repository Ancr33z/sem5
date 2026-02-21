#include <windows.h>
#include <tlhelp32.h>
#include <iostream>
#include <iomanip>

using namespace std;

int main() {
    HANDLE hSnapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (hSnapshot == INVALID_HANDLE_VALUE) {
        cout << "Error creating snapshot: " << GetLastError() << endl;
        return 1;
    }
    PROCESSENTRY32 pe;
    pe.dwSize = sizeof(PROCESSENTRY32);
    if (!Process32First(hSnapshot, &pe)) {
        cout << "Error getting first process: " << GetLastError() << endl;
        CloseHandle(hSnapshot);
        return 1;
    }
    cout << left << setw(30) << "Process Name"
        << setw(10) << "PID"
        << setw(10) << "Parent PID" << endl;
    cout << "------------------------------------------------" << endl;
    do {
        char processName[MAX_PATH];
        WideCharToMultiByte(CP_UTF8, 0, pe.szExeFile, -1, processName, MAX_PATH, NULL, NULL);

        cout << left << setw(30) << processName
            << setw(10) << pe.th32ProcessID
            << setw(10) << pe.th32ParentProcessID << endl;
    } while (Process32Next(hSnapshot, &pe));
    CloseHandle(hSnapshot);
    return 0;
}