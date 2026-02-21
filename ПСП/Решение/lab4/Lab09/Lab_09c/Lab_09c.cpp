// Lab-09c.cpp
// Каталог задаётся через аргументы командной строки.
// 1) Выводит содержимое каталога (первый уровень).
// 2) Бесконечно отслеживает изменения через ReadDirectoryChangesW и печатает тип события.
//
// Используемые WinAPI функции (из fileapi / sync-async I/O тематики):
// GetFileAttributesW, CreateFileW, FindFirstFileW, FindNextFileW, FindClose,
// ReadDirectoryChangesW, CloseHandle, GetLastError

#define UNICODE
#define _UNICODE

#include <windows.h>
#include <iostream>
#include <string>
#include <clocale>

static void PrintWinErrorCode(const wchar_t* where)
{
    DWORD e = GetLastError();
    std::wcerr << where << L" failed. GetLastError=" << e << L"\n";
}

static bool IsDotOrDotDot(const wchar_t* name)
{
    return (name[0] == L'.' && name[1] == L'\0') ||
        (name[0] == L'.' && name[1] == L'.' && name[2] == L'\0');
}

static std::wstring JoinPath(const std::wstring& dir, const std::wstring& tail)
{
    if (dir.empty()) return tail;
    if (dir.back() == L'\\' || dir.back() == L'/') return dir + tail;
    return dir + L"\\" + tail;
}

static void PrintDirectoryContentsFirstLevel(const std::wstring& dir)
{
    std::wstring mask = JoinPath(dir, L"*");

    WIN32_FIND_DATAW fdata{};
    HANDLE hFind = FindFirstFileW(mask.c_str(), &fdata);
    if (hFind == INVALID_HANDLE_VALUE) {
        PrintWinErrorCode(L"FindFirstFileW");
        return;
    }

    std::wcout << L"--- Содержимое каталога (1 уровень): " << dir << L" ---\n";

    do {
        if (IsDotOrDotDot(fdata.cFileName)) continue;

        bool isDir = (fdata.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0;
        std::wcout << (isDir ? L"[DIR]  " : L"[FILE] ") << fdata.cFileName << L"\n";

    } while (FindNextFileW(hFind, &fdata));

    FindClose(hFind);
    std::wcout << L"--- Конец списка ---\n\n";
}

static const wchar_t* ActionToString(DWORD action)
{
    switch (action) {
    case FILE_ACTION_ADDED:            return L"FILE_ACTION_ADDED (создано/добавлено)";
    case FILE_ACTION_REMOVED:          return L"FILE_ACTION_REMOVED (удалено)";
    case FILE_ACTION_MODIFIED:         return L"FILE_ACTION_MODIFIED (изменено)";
    case FILE_ACTION_RENAMED_OLD_NAME: return L"FILE_ACTION_RENAMED_OLD_NAME (старое имя при переименовании)";
    case FILE_ACTION_RENAMED_NEW_NAME: return L"FILE_ACTION_RENAMED_NEW_NAME (новое имя при переименовании)";
    default:                           return L"UNKNOWN_ACTION";
    }
}

int wmain(int argc, wchar_t* argv[])
{
    SetConsoleOutputCP(CP_UTF8);
    SetConsoleCP(CP_UTF8);
    setlocale(LC_ALL, ".UTF-8");

    if (argc < 2) {
        std::wcerr << L"Использование:\n"
            << L"  Lab-09c.exe \"C:\\\\Path\\\\To\\\\Directory\"\n";
        return 1;
    }

    std::wstring dir = argv[1];

    // 1) Проверка существования каталога
    DWORD attr = GetFileAttributesW(dir.c_str());
    if (attr == INVALID_FILE_ATTRIBUTES) {
        PrintWinErrorCode(L"GetFileAttributesW");
        return 2;
    }
    if ((attr & FILE_ATTRIBUTE_DIRECTORY) == 0) {
        std::wcerr << L"Ошибка: путь не является каталогом.\n";
        return 3;
    }

    // 2) Вывод содержимого каталога (1 уровень)
    PrintDirectoryContentsFirstLevel(dir);

    // 3) Открываем каталог для ReadDirectoryChangesW
    HANDLE hDir = CreateFileW(
        dir.c_str(),
        FILE_LIST_DIRECTORY,
        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        nullptr,
        OPEN_EXISTING,
        FILE_FLAG_BACKUP_SEMANTICS,   // обязательно для открытия каталога
        nullptr
    );

    if (hDir == INVALID_HANDLE_VALUE) {
        PrintWinErrorCode(L"CreateFileW (directory handle)");
        return 4;
    }

    // 4) Бесконечный цикл наблюдения
    //    Включаем все поддерживаемые фильтры изменений.
    const DWORD notifyFilter =
        FILE_NOTIFY_CHANGE_FILE_NAME |
        FILE_NOTIFY_CHANGE_DIR_NAME |
        FILE_NOTIFY_CHANGE_ATTRIBUTES |
        FILE_NOTIFY_CHANGE_SIZE |
        FILE_NOTIFY_CHANGE_LAST_WRITE |
        FILE_NOTIFY_CHANGE_LAST_ACCESS |
        FILE_NOTIFY_CHANGE_CREATION |
        FILE_NOTIFY_CHANGE_SECURITY;

    std::wcout << L"Отслеживание изменений в каталоге: " << dir << L"\n"
        << L"(Для выхода закройте окно консоли)\n\n";

    // Буфер под события (можно больше/меньше)
    BYTE buffer[64 * 1024];

    while (true) {
        DWORD bytesReturned = 0;

        BOOL ok = ReadDirectoryChangesW(
            hDir,
            buffer,
            (DWORD)sizeof(buffer),
            FALSE,              // FALSE = только текущий каталог (без подкаталогов)
            notifyFilter,
            &bytesReturned,
            nullptr,            // синхронный режим (без OVERLAPPED)
            nullptr
        );

        if (!ok) {
            PrintWinErrorCode(L"ReadDirectoryChangesW");
            break;
        }

        if (bytesReturned == 0) {
            // Обычно не бывает, но обработаем
            continue;
        }

        // Разбор цепочки FILE_NOTIFY_INFORMATION
        DWORD offset = 0;
        while (offset < bytesReturned) {
            FILE_NOTIFY_INFORMATION* fni =
                reinterpret_cast<FILE_NOTIFY_INFORMATION*>(buffer + offset);

            std::wstring name(fni->FileName, fni->FileNameLength / sizeof(WCHAR));

            std::wcout << L"[EVENT] " << ActionToString(fni->Action)
                << L" | " << name << L"\n";

            if (fni->NextEntryOffset == 0) break;
            offset += fni->NextEntryOffset;
        }

        std::wcout << std::flush;
    }

    CloseHandle(hDir);
    return 0;
}
