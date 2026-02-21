// Lab-09b.cpp
// WinAPI file I/O only from the provided MS Learn sources:
// CreateFileA, ReadFile, WriteFile, GetFileSizeEx, SetFilePointerEx,
// SetEndOfFile, FlushFileBuffers, GetLastError, CloseHandle.

#define _CRT_SECURE_NO_WARNINGS
#include <windows.h>

#include <iostream>
#include <string>
#include <cstdlib>
#include <cctype>

// ---------------------------
// Глобальные данные (по заданию)
// ---------------------------
static HANDLE g_hFile = INVALID_HANDLE_VALUE;

// Путь к файлу (копия, динамически)
static char* g_filePath = nullptr;

// Буфер содержимого файла
static char* g_buf = nullptr;
static DWORD  g_bufSize = 0;   // фактически прочитанные байты
static DWORD  g_bufCap = 0;   // емкость буфера (в байтах)

// Индексы строк (start/len) в g_buf
static size_t* g_lineStart = nullptr;
static size_t* g_lineLen = nullptr;
static size_t  g_lineCount = 0;

// Рабочий буфер для формирования нового содержимого файла
static char* g_workBuf = nullptr;
static DWORD g_workCap = 0;

// Последняя ошибка приложения (для валидаций, не WinAPI)
enum APP_ERR : DWORD {
    APP_OK = 0,
    APP_ERR_INVALID_HANDLE = 1,
    APP_ERR_NULL_ROW = 2,
    APP_ERR_BAD_POS = 3,
    APP_ERR_EMPTY_FILE = 4,
    APP_ERR_TOO_LARGE = 5,
    APP_ERR_NO_SCENARIO = 6,
    APP_ERR_ALLOC = 7
};

static DWORD g_appErr = APP_OK;
static DWORD g_winErr = 0; // GetLastError() при провале WinAPI вызова

static void ResetErrors()
{
    g_appErr = APP_OK;
    g_winErr = 0;
}

static void SetAppErr(DWORD e)
{
    g_appErr = e;
    g_winErr = 0;
}

static void CaptureWinErr()
{
    g_winErr = GetLastError();
    g_appErr = APP_OK;
}

static void PrintLastError(const char* where)
{
    if (g_winErr != 0) {
        std::cerr << where << " failed. Win32 error code: " << g_winErr << "\n";
        return;
    }
    if (g_appErr != APP_OK) {
        std::cerr << where << " failed. App error code: " << g_appErr << "\n";
        return;
    }
    std::cerr << where << " failed.\n";
}

static void FreeGlobals()
{
    if (g_filePath) { delete[] g_filePath; g_filePath = nullptr; }

    if (g_buf) { delete[] g_buf; g_buf = nullptr; }
    g_bufSize = 0;
    g_bufCap = 0;

    if (g_lineStart) { delete[] g_lineStart; g_lineStart = nullptr; }
    if (g_lineLen) { delete[] g_lineLen; g_lineLen = nullptr; }
    g_lineCount = 0;

    if (g_workBuf) { delete[] g_workBuf; g_workBuf = nullptr; }
    g_workCap = 0;

    ResetErrors();
}

// ---------------------------
// Вспомогательные функции (без лишнего WinAPI)
// ---------------------------
static bool EnsureBufCap(DWORD needBytes)
{
    if (needBytes <= g_bufCap) return true;

    DWORD newCap = g_bufCap ? g_bufCap : 1024;
    while (newCap < needBytes) {
        // простое увеличение, без переполнений
        if (newCap > 0x7fffffff / 2) { newCap = needBytes; break; }
        newCap *= 2;
    }

    char* nb = new (std::nothrow) char[newCap];
    if (!nb) { SetAppErr(APP_ERR_ALLOC); return false; }

    if (g_buf && g_bufSize > 0) {
        std::memcpy(nb, g_buf, g_bufSize);
    }

    delete[] g_buf;
    g_buf = nb;
    g_bufCap = newCap;
    return true;
}

static bool EnsureWorkCap(DWORD needBytes)
{
    if (needBytes <= g_workCap) return true;

    DWORD newCap = g_workCap ? g_workCap : 1024;
    while (newCap < needBytes) {
        if (newCap > 0x7fffffff / 2) { newCap = needBytes; break; }
        newCap *= 2;
    }

    char* nb = new (std::nothrow) char[newCap];
    if (!nb) { SetAppErr(APP_ERR_ALLOC); return false; }

    delete[] g_workBuf;
    g_workBuf = nb;
    g_workCap = newCap;
    return true;
}

static bool SeekFileBegin(HANDLE hFile)
{
    LARGE_INTEGER zero{};
    if (!SetFilePointerEx(hFile, zero, nullptr, FILE_BEGIN)) {
        CaptureWinErr();
        return false;
    }
    return true;
}

static bool LoadFileToBuffer(HANDLE hFile)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return false;
    }

    LARGE_INTEGER li{};
    if (!GetFileSizeEx(hFile, &li)) {
        CaptureWinErr();
        return false;
    }

    if (li.QuadPart < 0 || li.QuadPart > 0x7fffffff) {
        SetAppErr(APP_ERR_TOO_LARGE);
        return false;
    }

    DWORD size = (DWORD)li.QuadPart;

    // +1 под '\0'
    if (!EnsureBufCap(size + 1)) {
        return false;
    }

    if (!SeekFileBegin(hFile)) {
        return false;
    }

    DWORD total = 0;
    while (total < size) {
        DWORD chunk = 0;
        DWORD toRead = size - total;
        if (!ReadFile(hFile, g_buf + total, toRead, &chunk, nullptr)) {
            CaptureWinErr();
            return false;
        }
        if (chunk == 0) break; // EOF/странный случай
        total += chunk;
    }

    g_bufSize = total;
    g_buf[g_bufSize] = '\0';
    return true;
}

static bool RebuildLineIndex()
{
    ResetErrors();

    // очистим старые индексы
    if (g_lineStart) { delete[] g_lineStart; g_lineStart = nullptr; }
    if (g_lineLen) { delete[] g_lineLen;   g_lineLen = nullptr; }
    g_lineCount = 0;

    if (!g_buf || g_bufSize == 0) {
        g_lineCount = 0;
        return true;
    }

    // 1) посчитать строки
    size_t count = 0;
    size_t i = 0;

    while (i < g_bufSize) {
        size_t start = i;
        while (i < g_bufSize && g_buf[i] != '\r' && g_buf[i] != '\n') {
            i++;
        }
        (void)start;
        count++;

        if (i < g_bufSize) {
            // пропуск \r\n или одиночного \r / \n
            if (g_buf[i] == '\r' && (i + 1) < g_bufSize && g_buf[i + 1] == '\n') i += 2;
            else i += 1;
        }
    }

    g_lineStart = new (std::nothrow) size_t[count];
    g_lineLen = new (std::nothrow) size_t[count];
    if (!g_lineStart || !g_lineLen) {
        SetAppErr(APP_ERR_ALLOC);
        if (g_lineStart) { delete[] g_lineStart; g_lineStart = nullptr; }
        if (g_lineLen) { delete[] g_lineLen;   g_lineLen = nullptr; }
        g_lineCount = 0;
        return false;
    }

    // 2) заполнить
    i = 0;
    size_t idx = 0;
    while (i < g_bufSize && idx < count) {
        size_t start = i;
        while (i < g_bufSize && g_buf[i] != '\r' && g_buf[i] != '\n') {
            i++;
        }
        size_t len = i - start;

        g_lineStart[idx] = start;
        g_lineLen[idx] = len;
        idx++;

        if (i < g_bufSize) {
            if (g_buf[i] == '\r' && (i + 1) < g_bufSize && g_buf[i + 1] == '\n') i += 2;
            else i += 1;
        }
    }

    g_lineCount = idx;
    return true;
}

static size_t NormalizePosForInsert(int pos)
{
    // Возвращает индекс вставки [0..g_lineCount], либо (size_t)-1 при ошибке
    if (pos > 0) {
        size_t p = (size_t)pos;
        if (p > g_lineCount + 1) return (size_t)-1;
        return p - 1;
    }
    if (pos == 0) return 0;
    if (pos == -1) return g_lineCount;
    return (size_t)-1;
}

static size_t NormalizePosForExistingLine(int pos)
{
    // Возвращает индекс существующей строки [0..g_lineCount-1], либо (size_t)-1
    if (g_lineCount == 0) return (size_t)-1;

    if (pos > 0) {
        size_t p = (size_t)pos;
        if (p == 0 || p > g_lineCount) return (size_t)-1;
        return p - 1;
    }
    if (pos == 0) return 0;
    if (pos == -1) return g_lineCount - 1;
    return (size_t)-1;
}

static void TrimRowEndCRLF(char* s)
{
    if (!s) return;
    size_t n = std::strlen(s);
    while (n > 0 && (s[n - 1] == '\r' || s[n - 1] == '\n')) {
        s[n - 1] = '\0';
        n--;
    }
}

static bool RewriteFileFromWorkBuf(HANDLE hFile, DWORD bytesToWrite)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return false;
    }

    if (!SeekFileBegin(hFile)) return false;

    DWORD total = 0;
    while (total < bytesToWrite) {
        DWORD written = 0;
        DWORD toWrite = bytesToWrite - total;
        if (!WriteFile(hFile, g_workBuf + total, toWrite, &written, nullptr)) {
            CaptureWinErr();
            return false;
        }
        if (written == 0) {
            // невозможно продвинуться — считаем ошибкой
            SetAppErr(APP_ERR_NO_SCENARIO);
            return false;
        }
        total += written;
    }

    // Обрезать файл до текущего положения файлового указателя
    if (!SetEndOfFile(hFile)) {
        CaptureWinErr();
        return false;
    }

    // Сброс буферов на диск
    if (!FlushFileBuffers(hFile)) {
        CaptureWinErr();
        return false;
    }

    return true;
}

// ---------------------------
// Требуемые по заданию функции
// ---------------------------
BOOL OpenFile(LPSTR filePath)
{
    ResetErrors();

    if (!filePath) {
        SetAppErr(APP_ERR_NO_SCENARIO);
        return FALSE;
    }

    // если файл уже открыт — закрыть и освободить
    if (g_hFile != INVALID_HANDLE_VALUE) {
        CloseHandle(g_hFile);
        g_hFile = INVALID_HANDLE_VALUE;
    }
    FreeGlobals();

    // сохранить путь глобально
    size_t len = std::strlen(filePath);
    g_filePath = new (std::nothrow) char[len + 1];
    if (!g_filePath) {
        SetAppErr(APP_ERR_ALLOC);
        return FALSE;
    }
    std::memcpy(g_filePath, filePath, len + 1);

    // открыть существующий файл (если не существует — ошибка по заданию)
    g_hFile = CreateFileA(
        g_filePath,
        GENERIC_READ | GENERIC_WRITE,
        FILE_SHARE_READ,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr
    );

    if (g_hFile == INVALID_HANDLE_VALUE) {
        CaptureWinErr();
        FreeGlobals();
        return FALSE;
    }

    if (!LoadFileToBuffer(g_hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    return TRUE;
}

BOOL AddRow(HANDLE hFile, LPSTR row, INT pos)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return FALSE;
    }
    if (row == nullptr) {
        SetAppErr(APP_ERR_NULL_ROW);
        return FALSE;
    }

    // обновить содержимое/индексы
    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    TrimRowEndCRLF(row);

    size_t ins = NormalizePosForInsert((int)pos);
    if (ins == (size_t)-1) {
        SetAppErr(APP_ERR_BAD_POS);
        return FALSE;
    }

    const size_t newRowLen = std::strlen(row);
    const size_t newLineCount = g_lineCount + 1;

    // посчитать размер итогового файла (всегда пишем CRLF после каждой строки)
    size_t outSize64 = 0;
    for (size_t i = 0; i < g_lineCount; ++i) {
        outSize64 += g_lineLen[i] + 2;
    }
    outSize64 += newRowLen + 2;

    if (outSize64 > 0x7fffffff) {
        SetAppErr(APP_ERR_TOO_LARGE);
        return FALSE;
    }

    DWORD outSize = (DWORD)outSize64;
    if (!EnsureWorkCap(outSize)) return FALSE;

    // собрать новый текст
    size_t w = 0;
    for (size_t i = 0; i < newLineCount; ++i) {
        bool isInserted = (i == ins);

        if (isInserted) {
            if (newRowLen > 0) {
                std::memcpy(g_workBuf + w, row, newRowLen);
                w += newRowLen;
            }
        }
        else {
            // индекс исходной строки
            size_t src = (i < ins) ? i : (i - 1);
            size_t lenL = g_lineLen[src];
            if (lenL > 0) {
                std::memcpy(g_workBuf + w, g_buf + g_lineStart[src], lenL);
                w += lenL;
            }
        }

        // CRLF
        g_workBuf[w++] = '\r';
        g_workBuf[w++] = '\n';
    }

    if (w != outSize) {
        // защитная проверка
        SetAppErr(APP_ERR_NO_SCENARIO);
        return FALSE;
    }

    if (!RewriteFileFromWorkBuf(hFile, outSize)) return FALSE;

    // обновить буфер/индексы после записи
    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    return TRUE;
}

BOOL RemRow(HANDLE hFile, INT pos)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return FALSE;
    }

    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    if (g_lineCount == 0) {
        SetAppErr(APP_ERR_EMPTY_FILE);
        return FALSE;
    }

    size_t rem = NormalizePosForExistingLine((int)pos);
    if (rem == (size_t)-1) {
        SetAppErr(APP_ERR_BAD_POS);
        return FALSE;
    }

    const size_t newLineCount = g_lineCount - 1;

    // размер итогового файла
    size_t outSize64 = 0;
    for (size_t i = 0; i < g_lineCount; ++i) {
        if (i == rem) continue;
        outSize64 += g_lineLen[i] + 2;
    }

    if (outSize64 > 0x7fffffff) {
        SetAppErr(APP_ERR_TOO_LARGE);
        return FALSE;
    }

    DWORD outSize = (DWORD)outSize64;
    if (outSize > 0 && !EnsureWorkCap(outSize)) return FALSE;

    // собрать
    size_t w = 0;
    for (size_t i = 0, kept = 0; i < g_lineCount; ++i) {
        if (i == rem) continue;

        size_t lenL = g_lineLen[i];
        if (lenL > 0) {
            std::memcpy(g_workBuf + w, g_buf + g_lineStart[i], lenL);
            w += lenL;
        }
        g_workBuf[w++] = '\r';
        g_workBuf[w++] = '\n';
        kept++;
        (void)kept;
    }

    if (w != outSize) {
        SetAppErr(APP_ERR_NO_SCENARIO);
        return FALSE;
    }

    if (!RewriteFileFromWorkBuf(hFile, outSize)) return FALSE;

    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    return TRUE;
}

BOOL PrintRow(HANDLE hFile, INT pos)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return FALSE;
    }

    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    if (g_lineCount == 0) {
        SetAppErr(APP_ERR_EMPTY_FILE);
        return FALSE;
    }

    size_t idx = NormalizePosForExistingLine((int)pos);
    if (idx == (size_t)-1) {
        SetAppErr(APP_ERR_BAD_POS);
        return FALSE;
    }

    // печать без дополнительного WinAPI
    std::cout << (idx + 1) << ") ";
    std::cout.write(g_buf + g_lineStart[idx], (std::streamsize)g_lineLen[idx]);
    std::cout << "\n";
    return TRUE;
}

BOOL PrintRows(HANDLE hFile)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return FALSE;
    }

    if (!LoadFileToBuffer(hFile)) return FALSE;
    if (!RebuildLineIndex()) return FALSE;

    if (g_lineCount == 0) {
        std::cout << "(Файл пуст)\n";
        return TRUE;
    }

    for (size_t i = 0; i < g_lineCount; ++i) {
        std::cout << (i + 1) << ") ";
        std::cout.write(g_buf + g_lineStart[i], (std::streamsize)g_lineLen[i]);
        std::cout << "\n";
    }

    return TRUE;
}

BOOL CloseFile(HANDLE hFile)
{
    ResetErrors();

    if (hFile == INVALID_HANDLE_VALUE || hFile != g_hFile) {
        SetAppErr(APP_ERR_INVALID_HANDLE);
        return FALSE;
    }

    if (!CloseHandle(g_hFile)) {
        CaptureWinErr();
        return FALSE;
    }

    g_hFile = INVALID_HANDLE_VALUE;
    FreeGlobals();
    return TRUE;
}

// ---------------------------
// Ввод/меню
// ---------------------------
static bool ReadIntSafe(const char* prompt, int& out)
{
    while (true) {
        std::cout << prompt;
        std::string s;
        if (!std::getline(std::cin, s)) return false;

        // trim spaces
        size_t b = 0;
        while (b < s.size() && std::isspace((unsigned char)s[b])) b++;
        size_t e = s.size();
        while (e > b && std::isspace((unsigned char)s[e - 1])) e--;

        std::string t = s.substr(b, e - b);
        if (t.empty()) {
            std::cout << "Ошибка ввода. Введите целое число.\n";
            continue;
        }

        char* endp = nullptr;
        long v = std::strtol(t.c_str(), &endp, 10);
        if (endp == t.c_str() || *endp != '\0') {
            std::cout << "Ошибка ввода. Введите целое число.\n";
            continue;
        }
        out = (int)v;
        return true;
    }
}

static std::string ReadLineSafe(const char* prompt)
{
    std::cout << prompt;
    std::string s;
    std::getline(std::cin, s);
    return s;
}

static std::string UnquotePath(std::string p)
{
    if (p.size() >= 2 && p.front() == '"' && p.back() == '"') {
        return p.substr(1, p.size() - 2);
    }
    return p;
}

int main()
{
    // Можно включить русскую локаль через CRT, WinAPI не используем.
    std::setlocale(LC_ALL, "");

    while (true) {
        std::cout << "\n===== Lab-09b =====\n"
            << "1) OpenFile\n"
            << "2) AddRow\n"
            << "3) RemRow\n"
            << "4) PrintRow\n"
            << "5) PrintRows\n"
            << "6) CloseFile\n"
            << "0) Exit\n";

        int cmd = 0;
        if (!ReadIntSafe("Выбор: ", cmd)) break;

        if (cmd == 0) {
            if (g_hFile != INVALID_HANDLE_VALUE) {
                CloseFile(g_hFile);
            }
            break;
        }

        switch (cmd) {
        case 1: {
            std::string path = UnquotePath(ReadLineSafe("Введите путь к файлу: "));
            if (path.empty()) {
                std::cout << "Путь пуст.\n";
                break;
            }

            // ANSI путь (LPSTR)
            std::string tmp = path;
            if (!OpenFile((LPSTR)tmp.c_str())) {
                PrintLastError("OpenFile");
            }
            else {
                std::cout << "Файл открыт.\n";
            }
            break;
        }
        case 2: {
            if (g_hFile == INVALID_HANDLE_VALUE) {
                std::cout << "Сначала откройте файл (OpenFile).\n";
                break;
            }

            int pos = 0;
            ReadIntSafe("Введите pos ( >0 / 0 / -1 ): ", pos);

            std::string row = ReadLineSafe("Введите строку (студента): ");
            // передаем как LPSTR (внутри AddRow сделаем trim CRLF)
            std::string tmp = row;

            if (!AddRow(g_hFile, (LPSTR)tmp.c_str(), (INT)pos)) {
                PrintLastError("AddRow");
            }
            else {
                std::cout << "Строка добавлена.\n";
            }
            break;
        }
        case 3: {
            if (g_hFile == INVALID_HANDLE_VALUE) {
                std::cout << "Сначала откройте файл (OpenFile).\n";
                break;
            }

            int pos = 0;
            ReadIntSafe("Введите pos ( >0 / 0 / -1 ): ", pos);

            if (!RemRow(g_hFile, (INT)pos)) {
                PrintLastError("RemRow");
            }
            else {
                std::cout << "Строка удалена.\n";
            }
            break;
        }
        case 4: {
            if (g_hFile == INVALID_HANDLE_VALUE) {
                std::cout << "Сначала откройте файл (OpenFile).\n";
                break;
            }

            int pos = 0;
            ReadIntSafe("Введите pos ( >0 / 0 / -1 ): ", pos);

            if (!PrintRow(g_hFile, (INT)pos)) {
                PrintLastError("PrintRow");
            }
            break;
        }
        case 5: {
            if (g_hFile == INVALID_HANDLE_VALUE) {
                std::cout << "Сначала откройте файл (OpenFile).\n";
                break;
            }

            if (!PrintRows(g_hFile)) {
                PrintLastError("PrintRows");
            }
            break;
        }
        case 6: {
            if (g_hFile == INVALID_HANDLE_VALUE) {
                std::cout << "Файл не открыт.\n";
                break;
            }

            if (!CloseFile(g_hFile)) {
                PrintLastError("CloseFile");
            }
            else {
                std::cout << "Файл закрыт.\n";
            }
            break;
        }
        default:
            std::cout << "Неизвестная команда.\n";
            break;
        }
    }

    return 0;
}