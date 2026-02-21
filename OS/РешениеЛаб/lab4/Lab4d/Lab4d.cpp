#include <windows.h>
#include <iostream>
#include <tlhelp32.h>

using namespace std;

void ListThreads(DWORD processId) {
    // Создание снимка всех потоков
    HANDLE hSnap = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
    if (hSnap == INVALID_HANDLE_VALUE) {
        cerr << "Ошибка создания снимка: " << GetLastError() << endl;
        return;
    }

    THREADENTRY32 threadEntry;
    threadEntry.dwSize = sizeof(threadEntry);

    // Получаем первый поток
    if (Thread32First(hSnap, &threadEntry)) {
        do {
            // Выводим идентификаторы потоков, которые принадлежат нашему процессу
            if (threadEntry.th32OwnerProcessID == processId) {
                cout << "Thread ID: " << threadEntry.th32ThreadID << endl;
            }
        } while (Thread32Next(hSnap, &threadEntry));  // Получаем следующий поток
    }
    else {
        cerr << "Ошибка при получении потока: " << GetLastError() << endl;
    }

    // Закрываем дескриптор снимка
    CloseHandle(hSnap);
}

int main() {
    DWORD processId = GetCurrentProcessId();  // Получаем идентификатор текущего процесса

    cout << "Список потоков в процессе с ID " << processId << ":\n";
    ListThreads(processId);

    return 0;
}
