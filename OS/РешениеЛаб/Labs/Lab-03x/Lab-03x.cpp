#define _CRT_SECURE_NO_WARNINGS
#include <windows.h>
#include <iostream>
#include <stdlib.h>
using namespace std;
int main(int argc, char* argv[]) {
    int iterations = 0;
    if (argc > 1) {
        iterations = atoi(argv[1]);
    }
    else {
        char* env_iter = getenv("ITER_NUM");
        if (env_iter != NULL) {
            iterations = atoi(env_iter);
        }
        else {
            cout << "Error: No iterations specified" << endl;
            ExitProcess(1);
        }
    }
    if (iterations <= 0) {
        cout << "Error: Invalid number of iterations" << endl;
        ExitProcess(1);
    }
    cout << "PID: " << GetCurrentProcessId() << ", Iterations: " << iterations << endl;
    for (int i = 0; i < iterations; i++) {
        cout << "PID: " << GetCurrentProcessId() << ", Iteration: " << (i + 1) << endl;
        Sleep(500);
    }
    return 0;
}